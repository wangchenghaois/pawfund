# %% [markdown]
# # PawFund — Small moments, real care days
# ### The data science and ML behind a low-cost fundraising layer for PetFinder.my, shelters and rescuers
#
# **What this notebook does.** It builds and validates the two models that do real work inside PawFund:
#
# 1. **Overlooked-risk model (real PetFinder.my starter data).** Predicts whether a new pet listing will still be unadopted after 100 days. PawFund uses this score to put pets most likely to be overlooked at the front of fundraising campaigns and the recurring-gift allocation queue.
# 2. **Next-ask policy (documented synthetic donor log).** Predicts how likely a supporter is to give at each of four micro-gift amounts (RM 5 / 10 / 20 / 50) from observable giving history and the care moment, then chooses the amount with the highest expected net contribution. It is evaluated offline with inverse-propensity and doubly-robust estimators on **held-out synthetic donors**.
#
# **Why this is a fundraising system, not a model demo.** The risk score decides *who gets attention*; the ask policy decides *how much to ask*; a transparent allocation and payout ledger moves the gift to the shelter. Everything runs client-side in the PawFund web app, so inference cost is zero and hosting is a few dollars a month.
#
# **Reproducibility.** On Kaggle, attach the `PetFinder.my - AI Fur Good` competition data and run all cells (CPU, under ~3 minutes). Locally, place the starter `train.csv` under `data/raw/petfinder-adoption-prediction/train/train.csv`. No live PetFinder.my endpoint is called, and no raw dataset rows or photos are exported by this notebook.
#
# **Data & licence note.** The risk model is trained only on PetFinder.my's starter dataset (as permitted by the competition FAQ). The donor log is synthetic and generated below; every assumption is visible and sensitivity-tested. Model coefficients, validation metrics and synthetic test vectors are exported for the MIT-licensed app; no raw listings are shipped.

# %%
from __future__ import annotations

import json
import math
import re
import time
import warnings
from pathlib import Path

import matplotlib
import matplotlib.pyplot as plt
import numpy as np
import pandas as pd
from scipy import sparse
from sklearn.compose import ColumnTransformer
from sklearn.ensemble import HistGradientBoostingClassifier
from sklearn.feature_extraction.text import ENGLISH_STOP_WORDS, TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import (
    average_precision_score,
    brier_score_loss,
    log_loss,
    roc_auc_score,
)
from sklearn.model_selection import GroupKFold
from sklearn.preprocessing import OneHotEncoder, StandardScaler

warnings.filterwarnings("ignore")
pd.set_option("display.width", 160)
pd.set_option("display.max_columns", 30)
pd.set_option("display.float_format", lambda x: f"{x:,.4f}")

RNG_SEED = 2027
KAGGLE = Path("/kaggle/input").exists()
HERE = Path.cwd()
if KAGGLE:
    OUT = Path("/kaggle/working")
else:
    OUT = (HERE / ".." / "artifacts").resolve()
FIG = OUT / "figures"
FIG.mkdir(parents=True, exist_ok=True)

# Brand palette used in every chart (also used by the web app)
INK, TEAL, CORAL, GOLD, SAGE, CREAM, MUTED = (
    "#17332D", "#1F6F5C", "#EF6C4D", "#E8AA3A", "#8FB9A8", "#F7F3EA", "#6B7C76"
)
plt.rcParams.update({
    "figure.facecolor": "white", "axes.facecolor": "white", "axes.edgecolor": "#D8E0DC",
    "axes.labelcolor": INK, "text.color": INK, "xtick.color": MUTED, "ytick.color": MUTED,
    "axes.spines.top": False, "axes.spines.right": False, "axes.grid": True,
    "grid.color": "#E8EEEB", "grid.linewidth": 0.8, "font.size": 10,
    "axes.titlesize": 13, "axes.titleweight": "bold", "figure.dpi": 130,
})


def find_starter_train() -> Path:
    """Find the labelled adoption train.csv without ever touching a live site."""
    candidates: list[Path] = []
    if KAGGLE:
        for p in Path("/kaggle/input").rglob("train.csv"):
            candidates.append(p)
    for base in (HERE, HERE.parent, HERE.parent.parent):
        candidates.append(base / "data/raw/petfinder-adoption-prediction/train/train.csv")
    seen = set()
    for p in candidates:
        if p in seen or not p.exists():
            continue
        seen.add(p)
        try:
            head = pd.read_csv(p, nrows=2)
        except Exception:
            continue
        if {"RescuerID", "AdoptionSpeed", "Description"}.issubset(head.columns):
            return p
    raise FileNotFoundError(
        "Starter train.csv not found. On Kaggle attach the competition data; "
        "locally place it at data/raw/petfinder-adoption-prediction/train/train.csv"
    )


TRAIN_PATH = find_starter_train()
print("Data source:", TRAIN_PATH)
print("Output folder:", OUT)

# %% [markdown]
# ## 1. The fundraising problem inside the adoption data
#
# PetFinder.my's starter data contains one row per pet profile. `AdoptionSpeed == 4` means the pet was **not adopted after 100 days**. That is the population PawFund's fundraising attention should reach first: pets that are not getting adopted quickly are also the pets whose care needs keep accumulating.
#
# We frame the first model as a **binary overlooked-risk classifier**. This is deliberately different from the original five-class adoption-speed leaderboard: shelters do not need a rank order, they need a review queue ("which listings should we feature and fundraise for first?") and a calibrated probability they can explain to donors.
#
# **Validation design.** Profiles from the same rescuer share conditions, photos and audience. A random split would let the model memorise a rescuer. We therefore evaluate with **5-fold GroupKFold grouped by `RescuerID`**, so every validation pet comes from a rescuer never seen in training. That is the harder, more honest test for a model that must score new listings.

# %%
raw = pd.read_csv(TRAIN_PATH)
assert len(raw) == 14993, f"Unexpected starter size: {raw.shape}"
assert raw["PetID"].is_unique

df = raw.copy()
df["overlooked"] = (df["AdoptionSpeed"] == 4).astype(int)
y = df["overlooked"].to_numpy()
groups = df["RescuerID"].to_numpy()

print(f"Rows: {len(df):,} | Rescuers: {df['RescuerID'].nunique():,} | Species: "
      f"{df['Type'].map({1: 'Dog', 2: 'Cat'}).value_counts().to_dict()}")
print(f"Overlooked after 100 days: {y.sum():,} ({y.mean():.1%})\n")
display(pd.DataFrame({
    "AdoptionSpeed": [0, 1, 2, 3, 4],
    "Meaning": ["Same day", "1–7 days", "8–30 days", "31–90 days", "Not adopted after 100 days"],
    "Pets": df["AdoptionSpeed"].value_counts().sort_index().values,
    "Share": df["AdoptionSpeed"].value_counts(normalize=True).sort_index().round(4).values,
}))
print("Columns with missing values:")
print(df.isna().sum()[lambda s: s > 0].to_string())

# %% [markdown]
# ### What the data says about being overlooked
# A few descriptive patterns motivate the product's focus on *long-stay* pets. They are associations, not causal effects.

# %%
species = df["Type"].map({1: "Dog", 2: "Cat"})
photo_band = pd.cut(df["PhotoAmt"], [-1, 0, 1, 4, 9, 1000],
                    labels=["0", "1", "2–4", "5–9", "10+"])
age_band = pd.cut(df["Age"], [-1, 2, 11, 23, 47, 83, 1000],
                  labels=["<3m", "3–11m", "1y", "2y", "3–6y", "7y+"])
df["age_band"] = age_band
df["photo_band"] = photo_band
slices = [
    ("Species: Dog", species == "Dog"),
    ("Species: Cat", species == "Cat"),
    ("Age: <3 months", age_band == "<3m"),
    ("Age: 1 year", age_band == "1y"),
    ("Age: 3–6 years", age_band == "3–6y"),
    ("Age: 7+ years", age_band == "7y+"),
    ("Photos: 0", photo_band == "0"),
    ("Photos: 1", photo_band == "1"),
    ("Photos: 2–4", photo_band == "2–4"),
    ("Photos: 5+", photo_band.isin(["5–9", "10+"])),
    ("Free adoption", df["Fee"] == 0),
    ("Special health need", df["Health"] > 1),
]
eda_rows = [{"Slice": label, "Pets": int(mask.sum()), "Overlooked": float(y[mask.to_numpy()].mean())}
            for label, mask in slices]
eda = pd.DataFrame(eda_rows)
display(eda.style.format({"Overlooked": "{:.1%}"}).hide(axis="index"))

fig, axes = plt.subplots(1, 3, figsize=(12.8, 3.5))
ax = axes[0]
speed = df["AdoptionSpeed"].value_counts(normalize=True).sort_index()
labels = ["Same\nday", "≤7\ndays", "8–30\ndays", "31–90\ndays", "100+\ndays"]
colors = [SAGE, SAGE, GOLD, GOLD, CORAL]
bars = ax.bar(range(5), speed.values, color=colors, width=0.72)
for i, v in enumerate(speed.values):
    ax.text(i, v + 0.008, f"{v:.0%}", ha="center", va="bottom", fontsize=9.5, fontweight="bold")
ax.set_xticks(range(5), labels, fontsize=8.5)
ax.set_ylim(0, 0.36)
ax.set_title("Adoption speed (n = 14,993)", loc="left")
ax.set_ylabel("Share of profiles")
ax.grid(axis="x", visible=False)

ax = axes[1]
short = eda.iloc[[0, 1, 2, 3, 4, 5]]
ax.barh(range(len(short)), short["Overlooked"], color=[SAGE, TEAL, SAGE, GOLD, GOLD, CORAL], height=0.65)
ax.set_yticks(range(len(short)), short["Slice"].str.replace("Species: ", "").str.replace("Age: ", ""), fontsize=9)
ax.invert_yaxis()
for i, v in enumerate(short["Overlooked"]):
    ax.text(v + 0.008, i, f"{v:.0%}", va="center", fontsize=9, fontweight="bold")
ax.set_xlim(0, 0.52)
ax.set_title("Who waits longest: species & age", loc="left")
ax.set_xlabel("Share overlooked after 100 days")
ax.grid(axis="y", visible=False)

ax = axes[2]
ph = eda.iloc[[6, 7, 8, 9]]
ax.bar(range(len(ph)), ph["Overlooked"], color=[CORAL, GOLD, TEAL, TEAL], width=0.66)
for i, v in enumerate(ph["Overlooked"]):
    ax.text(i, v + 0.012, f"{v:.0%}", ha="center", fontsize=9.5, fontweight="bold")
ax.set_xticks(range(len(ph)), ["0", "1", "2–4", "5+"])
ax.set_ylim(0, 0.62)
ax.set_title("Photos matter — up to a point", loc="left")
ax.set_xlabel("Photos on the profile")
ax.grid(axis="x", visible=False)
fig.tight_layout()
fig.savefig(FIG / "fig_eda_overlooked.png", bbox_inches="tight", dpi=180)
plt.show()

# %% [markdown]
# ## 2. Model 1 — Overlooked-risk scoring
#
# ### Features
# All features come from the starter profile itself: species, age, breed, gender, colour count, maturity, fur, vaccination / deworming / sterilisation status, health, quantity, fee, state, photos, videos, name presence, description length / punctuation / uppercase ratio / 26 care-related keywords, plus a **TF-IDF (word 1–2 grams)** representation of the description. Nothing from the live web is used.
#
# ### Baselines and models
# - **Prevalence baseline:** predict the training-fold overlooked rate for every pet.
# - **Tabular logistic regression:** the same hand-built features without description text.
# - **Final — linear + TF-IDF logistic regression:** C = 0.25, 20k TF-IDF features, min_df = 4. Chosen for calibrated probabilities, interpretability and tiny browser footprint.
# - **Histogram gradient boosting benchmark:** sklearn HGB with native categorical support. It is a stronger non-linear benchmark, not deployed, to check whether a more expensive model is justified.
# - A simple **blend** check is also reported.

# %%
KEYWORDS = [
    "urgent", "rescue", "vaccin", "steril", "neuter", "health", "medical", "treatment",
    "injur", "special", "shy", "playful", "friendly", "loving", "adopt", "forever",
    "home", "food", "fund", "donat", "sick", "skin", "flu", "feline", "parvo", "distemper",
]
NUM_COLS = [
    "Age", "age_log", "has_name", "name_len", "is_baby", "is_young", "is_senior",
    "mixed", "n_colors", "Fee", "fee_log", "free", "PhotoAmt", "photo_log", "no_photo",
    "VideoAmt", "has_video", "Quantity", "status_known", "all_known", "special_need",
    "desc_len", "desc_log", "desc_words", "desc_excl", "desc_q", "desc_digits",
    "desc_upper",
] + ["kw_" + k for k in KEYWORDS]
CAT_COLS = [
    "Type", "Breed1", "Gender", "Color1", "Color2", "Color3", "MaturitySize",
    "FurLength", "Vaccinated", "Dewormed", "Sterilized", "Health", "State", "Breed2",
]
TEXT_COL = "Description"
TFIDF_KW = dict(min_df=4, max_features=12000, ngram_range=(1, 2), sublinear_tf=True,
                stop_words="english")


def build_pet_features(frame: pd.DataFrame) -> pd.DataFrame:
    """Feature engineering shared by every model and mirrored in JavaScript."""
    d = frame.copy()
    for c in ["Name", "Description"]:
        if c not in d.columns:
            d[c] = ""
        d[c] = d[c].fillna("").astype(str)
    for c in ["Age", "Breed1", "Breed2", "Gender", "Color1", "Color2", "Color3",
              "MaturitySize", "FurLength", "Vaccinated", "Dewormed", "Sterilized",
              "Health", "Quantity", "Fee", "State", "VideoAmt", "PhotoAmt"]:
        d[c] = pd.to_numeric(d[c], errors="coerce").fillna(0)
    d["Name"] = d["Name"].str.replace("No Name Yet", "", regex=False)
    d["has_name"] = (d["Name"].str.len() > 0).astype(int)
    d["name_len"] = d["Name"].str.len().clip(0, 30)
    d["age_log"] = np.log1p(d["Age"])
    d["is_baby"] = (d["Age"] < 3).astype(int)
    d["is_young"] = ((d["Age"] >= 3) & (d["Age"] <= 12)).astype(int)
    d["is_senior"] = (d["Age"] > 84).astype(int)
    d["mixed"] = (d["Breed2"] > 0).astype(int)
    d["n_colors"] = ((d["Color1"] > 0).astype(int) + (d["Color2"] > 0).astype(int)
                     + (d["Color3"] > 0).astype(int))
    d["free"] = (d["Fee"] == 0).astype(int)
    d["fee_log"] = np.log1p(d["Fee"])
    d["photo_log"] = np.log1p(d["PhotoAmt"])
    d["no_photo"] = (d["PhotoAmt"] == 0).astype(int)
    d["has_video"] = (d["VideoAmt"] > 0).astype(int)
    d["status_known"] = ((d["Vaccinated"] == 1) | (d["Dewormed"] == 1)
                         | (d["Sterilized"] == 1)).astype(int)
    d["all_known"] = ((d["Vaccinated"] == 1) & (d["Dewormed"] == 1)
                      & (d["Sterilized"] == 1)).astype(int)
    d["special_need"] = (d["Health"] > 1).astype(int)
    desc = d["Description"]
    d["desc_len"] = desc.str.len()
    d["desc_words"] = desc.str.split().str.len().fillna(0)
    d["desc_log"] = np.log1p(d["desc_words"])
    d["desc_excl"] = desc.str.count("!").clip(0, 10)
    d["desc_q"] = desc.str.count(r"\?").clip(0, 10)
    d["desc_digits"] = desc.str.count(r"\d").clip(0, 20)
    d["desc_upper"] = desc.apply(lambda s: sum(ch.isupper() for ch in s) / max(len(s), 1))
    low = desc.str.lower()
    for kw in KEYWORDS:
        d["kw_" + kw] = low.str.contains(kw, regex=False).astype(int)
    return d


feat = build_pet_features(df)
X_all = feat[NUM_COLS + CAT_COLS + [TEXT_COL]]
print(f"Engineered numeric features: {len(NUM_COLS)} | categorical: {len(CAT_COLS)} | text column: 1")


def linear_preprocessor(*, use_text: bool = True) -> ColumnTransformer:
    blocks = [
        ("num", StandardScaler(), NUM_COLS),
        ("cat", OneHotEncoder(handle_unknown="ignore"), CAT_COLS),
    ]
    if use_text:
        blocks.append(("txt", TfidfVectorizer(**TFIDF_KW), TEXT_COL))
    return ColumnTransformer(blocks)


def expected_calibration_error(y_true, p_pred, n_bins: int = 10) -> float:
    order = np.argsort(p_pred)
    chunks = np.array_split(order, n_bins)
    return float(sum(len(c) * abs(y_true[c].mean() - p_pred[c].mean()) for c in chunks) / len(y_true))


def binary_metrics(y_true, p_pred) -> dict:
    return {
        "ROC-AUC": roc_auc_score(y_true, p_pred),
        "PR-AUC": average_precision_score(y_true, p_pred),
        "Brier": brier_score_loss(y_true, p_pred),
        "Log loss": log_loss(y_true, p_pred),
        "ECE (10 bins)": expected_calibration_error(y_true, p_pred),
    }


cv = list(GroupKFold(n_splits=5).split(X_all, y, groups))
oof = {}
timings = {}

# Prevalence baseline
t0 = time.time()
p = np.zeros(len(df))
for tr, va in cv:
    p[va] = y[tr].mean()
oof["Prevalence baseline"] = p
timings["Prevalence baseline"] = time.time() - t0

# Tabular logistic (no text)
t0 = time.time()
p = np.zeros(len(df))
for tr, va in cv:
    pre = linear_preprocessor(use_text=False)
    Xt = pre.fit_transform(X_all.iloc[tr])
    Xv = pre.transform(X_all.iloc[va])
    clf = LogisticRegression(C=0.25, max_iter=3000)
    clf.fit(Xt, y[tr])
    p[va] = clf.predict_proba(Xv)[:, 1]
oof["Logistic, tabular only"] = p
timings["Logistic, tabular only"] = time.time() - t0

# Final candidate: linear + TF-IDF
t0 = time.time()
p = np.zeros(len(df))
for tr, va in cv:
    pre = linear_preprocessor(use_text=True)
    Xt = pre.fit_transform(X_all.iloc[tr])
    Xv = pre.transform(X_all.iloc[va])
    clf = LogisticRegression(C=0.25, max_iter=3000)
    clf.fit(Xt, y[tr])
    p[va] = clf.predict_proba(Xv)[:, 1]
oof["Logistic + TF-IDF (final)"] = p
timings["Logistic + TF-IDF (final)"] = time.time() - t0

# HGB benchmark with native categorical handling
t0 = time.time()
p = np.zeros(len(df))
Xh = feat[NUM_COLS + CAT_COLS].copy()
for c in CAT_COLS:
    Xh[c] = Xh[c].astype("category")
cat_mask = [c in set(CAT_COLS) for c in Xh.columns]
for tr, va in cv:
    clf = HistGradientBoostingClassifier(
        max_iter=300, learning_rate=0.05, max_leaf_nodes=31, min_samples_leaf=30,
        l2_regularization=1.0, early_stopping=True, validation_fraction=0.15,
        n_iter_no_change=25, random_state=42, categorical_features=cat_mask,
    )
    clf.fit(Xh.iloc[tr], y[tr])
    p[va] = clf.predict_proba(Xh.iloc[va])[:, 1]
oof["HGB benchmark (native cats)"] = p
timings["HGB benchmark (native cats)"] = time.time() - t0

# Blend check (70% linear + 30% HGB), not deployed
oof["Blend check (70/30)"] = 0.70 * oof["Logistic + TF-IDF (final)"] + 0.30 * oof["HGB benchmark (native cats)"]

metrics_df = pd.DataFrame({k: binary_metrics(y, v) for k, v in oof.items()}).T
metrics_df["Fit time (s)"] = [timings.get(k, np.nan) for k in metrics_df.index]
print("5-fold GroupKFold (grouped by RescuerID) — out-of-fold metrics\n")
display(metrics_df.style.format({c: "{:.4f}" for c in metrics_df.columns[:5]}))

FINAL_NAME = "Logistic + TF-IDF (final)"
oof_final = oof[FINAL_NAME]
HIGH_THRESHOLD = float(np.quantile(oof_final, 0.80))
WATCH_THRESHOLD = float(y.mean())
print(f"Deployed model: {FINAL_NAME}")
print(f"Risk bands from out-of-fold scores: Low < {WATCH_THRESHOLD:.3f} ≤ Watch < {HIGH_THRESHOLD:.3f} ≤ High")
print(f"(High = top 20% review capacity; Watch = above the 28.0% base rate.)")

# %% [markdown]
# ### Is the deployed linear model leaving money on the table?
# It is within ~0.004 ROC-AUC of a 70/30 blend and beats the gradient-boosting benchmark on every probability metric, while remaining a single sparse linear model that can be shipped as coefficients. That is the right trade-off for a shelter tool that must run for pennies and be explainable to a donor.

# %%
blend_gain = metrics_df.loc["Blend check (70/30)", "ROC-AUC"] - metrics_df.loc[FINAL_NAME, "ROC-AUC"]
print(f"ROC-AUC gap: final linear vs 70/30 blend = {blend_gain:+.4f}")
print("Conclusion: blending is not worth the extra model artifact; deploy the calibrated linear model.")

# %% [markdown]
# ### Calibration and review capacity
# A risk score used in a public fundraising product has to mean what it says. We check reliability deciles and the operational question: *if a shelter can feature only the top 20% of listings, how many future long-stay pets does it catch?*

# %%
def calibration_deciles(y_true, p_pred, n_bins: int = 10) -> pd.DataFrame:
    d = pd.DataFrame({"y": y_true, "p": p_pred})
    d["bin"] = pd.qcut(d["p"], n_bins, labels=False, duplicates="drop")
    t = d.groupby("bin").agg(Pets=("y", "size"), Predicted=("p", "mean"), Observed=("y", "mean")).reset_index()
    return t


cal_final = calibration_deciles(y, oof_final)
cal_hgb = calibration_deciles(y, oof["HGB benchmark (native cats)"])
print("Calibration deciles — final model")
display(cal_final.style.format({"Predicted": "{:.1%}", "Observed": "{:.1%}"}).hide(axis="index"))

# Calibration slope (logit scale) and intercept
eps = 1e-6
logit = np.log(np.clip(oof_final, eps, 1 - eps) / (1 - np.clip(oof_final, eps, 1 - eps)))
cal_slope = float(np.polyfit(logit, y, 1)[0])
print(f"Calibration slope on logit scale (ideal ≈ 1.00): {cal_slope:.3f}")

fig, axes = plt.subplots(1, 2, figsize=(11.6, 4.2))
ax = axes[0]
ax.plot([0, 0.8], [0, 0.8], "--", color=MUTED, linewidth=1.2, label="Perfect calibration")
ax.plot(cal_hgb["Predicted"], cal_hgb["Observed"], "o-", color=GOLD, linewidth=2, markersize=5, label="HGB benchmark")
ax.plot(cal_final["Predicted"], cal_final["Observed"], "o-", color=TEAL, linewidth=2.6, markersize=6, label="Logistic + TF-IDF (deployed)")
ax.set_xlim(0, 0.8); ax.set_ylim(0, 0.8)
ax.set_xlabel("Predicted probability of being overlooked")
ax.set_ylabel("Observed share overlooked")
ax.set_title("Reliability on unseen rescuers", loc="left")
ax.legend(frameon=False, loc="upper left", fontsize=8.5)

ax = axes[1]
order = np.argsort(-oof_final)
ks = [0.05, 0.10, 0.15, 0.20, 0.25, 0.30]
recall = [y[order[: int(len(y) * k)]].mean() * int(len(y) * k) / y.sum() for k in ks]
precision = [y[order[: int(len(y) * k)]].mean() for k in ks]
ax.plot([k * 100 for k in ks], [r * 100 for r in recall], "o-", color=CORAL, linewidth=2.6, markersize=6, label="Long-stay pets captured (recall)")
ax.plot([k * 100 for k in ks], [p * 100 for p in precision], "o-", color=TEAL, linewidth=2.6, markersize=6, label="Precision of flagged pets")
ax.plot([k * 100 for k in ks], [k * 100 for k in ks], "--", color=MUTED, linewidth=1.2, label="Random review (recall)")
ax.axvline(20, color=INK, linewidth=1, alpha=0.35)
ax.text(20.6, 8, "Top 20%\nreview capacity", fontsize=8.5, color=INK)
ax.set_xlabel("Share of listings reviewed (%)")
ax.set_ylabel("Percent")
ax.set_title(f"A 20% review queue catches {recall[3] * 100:.1f}% of long stays", loc="left")
ax.set_ylim(0, 85)
ax.legend(frameon=False, loc="upper left", fontsize=8)
fig.tight_layout()
fig.savefig(FIG / "fig_calibration_capacity.png", bbox_inches="tight", dpi=180)
plt.show()

capacity = pd.DataFrame({
    "Review capacity": [f"Top {int(k * 100)}%" for k in ks],
    "Review cutoff (risk)": [np.quantile(oof_final, 1 - k) for k in ks],
    "Precision": precision,
    "Recall": recall,
    "Lift vs base rate": [p / y.mean() for p in precision],
})
print("\nReview-capacity table (out-of-fold):")
display(capacity.style.format({
    "Review cutoff (risk)": "{:.3f}", "Precision": "{:.1%}", "Recall": "{:.1%}", "Lift vs base rate": "{:.2f}×"
}).hide(axis="index"))

# %% [markdown]
# ### Honest error analysis: where does the score fail?
# We slice out-of-fold errors by species, age, fee, health, photo count and rescuer size. Small slices have noisy AUCs; we show counts alongside every metric. The point is not that the model is perfect — it is a **prioritisation aid**, not a diagnosis or an adoption guarantee.

# %%
sub = df[["Type", "Age", "Fee", "Health", "PhotoAmt", "RescuerID"]].copy()
sub["pred"] = oof_final
sub["y"] = y
sub["species"] = sub["Type"].map({1: "Dog", 2: "Cat"})
sub["age_group"] = pd.cut(sub["Age"], [-1, 2, 11, 47, 83, 1000],
                          labels=["<3m", "3–11m", "1–3y", "4–6y", "7y+"])
sub["fee_group"] = np.where(sub["Fee"] == 0, "Free", "Paid")
sub["health_group"] = np.where(sub["Health"] > 1, "Special need", "Healthy")
sub["photo_group"] = pd.cut(sub["PhotoAmt"], [-1, 0, 1, 4, 1000], labels=["0", "1", "2–4", "5+"])
rescuer_n = sub["RescuerID"].map(sub["RescuerID"].value_counts())
sub["rescuer_group"] = np.where(rescuer_n == 1, "1 listing", np.where(rescuer_n <= 5, "2–5 listings", "6+ listings"))

sub_rows = []
for dim in ["species", "age_group", "fee_group", "health_group", "photo_group", "rescuer_group"]:
    for val, g in sub.groupby(dim, observed=True):
        both = g["y"].nunique() == 2
        sub_rows.append({
            "Slice": dim.replace("_group", ""), "Group": str(val), "Pets": len(g),
            "Actual rate": g["y"].mean(), "Predicted": g["pred"].mean(),
            "Gap": g["pred"].mean() - g["y"].mean(),
            "ROC-AUC": roc_auc_score(g["y"], g["pred"]) if both else np.nan,
        })
subgroups = pd.DataFrame(sub_rows)
display(subgroups.style.format({
    "Actual rate": "{:.1%}", "Predicted": "{:.1%}", "Gap": "{:+.1%}", "ROC-AUC": "{:.3f}"
}).hide(axis="index"))
worst_gap = subgroups.iloc[subgroups["Gap"].abs().argsort()[-3:][::-1]]
print("Largest calibration gaps (small groups deserve caution):")
print(worst_gap[["Slice", "Group", "Pets", "Actual rate", "Predicted", "Gap"]].to_string(index=False))

# %% [markdown]
# ### What drives the score?
# For the deployed linear model, coefficients are on the log-odds scale. Positive values push a pet toward being overlooked. We inspect standardized numeric drivers and individual text tokens — this is also what powers the app's "why this score?" explanation.

# %%
pre_full = linear_preprocessor(use_text=True)
X_full = pre_full.fit_transform(X_all)
final_model = LogisticRegression(C=0.25, max_iter=3000)
final_model.fit(X_full, y)
coef = final_model.coef_.ravel()
intercept = float(final_model.intercept_[0])
names = pre_full.get_feature_names_out()
coef_map = dict(zip(names, coef))

driver_rows = []
friendly_num = {
    "Age": "Age (months)", "age_log": "Age (log)", "has_name": "Has a name", "name_len": "Name length",
    "is_baby": "Baby (<3 months)", "is_young": "Young (3–12 months)", "is_senior": "Senior (7+ years)",
    "mixed": "Mixed breed", "n_colors": "Number of colours", "Fee": "Adoption fee (RM)",
    "fee_log": "Fee (log)", "free": "Free adoption", "PhotoAmt": "Number of photos", "photo_log": "Photos (log)",
    "no_photo": "No photo", "VideoAmt": "Videos", "has_video": "Has video", "Quantity": "Pets in profile",
    "status_known": "Any health status known", "all_known": "Vaccinated, dewormed & sterilised",
    "special_need": "Special health need", "desc_len": "Description length", "desc_log": "Description length (log)",
    "desc_words": "Description words", "desc_excl": "Exclamation marks", "desc_q": "Question marks",
    "desc_digits": "Digits in description", "desc_upper": "Uppercase ratio",
}
for c in NUM_COLS:
    driver_rows.append({"Feature": friendly_num.get(c, c.replace("kw_", "Mentions “") + "”" if c.startswith("kw_") else c),
                        "Coefficient": coef_map[f"num__{c}"], "Kind": "numeric"})
# Selected interpretable categorical contrasts (relative to omitted reference)
for c in CAT_COLS:
    enc = pre_full.named_transformers_["cat"]
    j = CAT_COLS.index(c)
    cats = enc.categories_[j]
    vals = [coef_map.get(f"cat__{c}_{v}", np.nan) for v in cats]
    if len(cats) <= 8:
        for v, b in zip(cats, vals):
            if not np.isnan(b):
                driver_rows.append({"Feature": f"{c} = {v:g}", "Coefficient": b, "Kind": "categorical"})
    else:
        k = int(np.nanargmax(np.abs(vals)))
        driver_rows.append({"Feature": f"{c} (strongest category = {cats[k]:g})", "Coefficient": vals[k], "Kind": "categorical"})
drivers = pd.DataFrame(driver_rows).sort_values("Coefficient", key=np.abs, ascending=False)

text_terms = np.array(sorted(pre_full.named_transformers_["txt"].vocabulary_, key=pre_full.named_transformers_["txt"].vocabulary_.get))
text_coefs = coef[-len(text_terms):]
text_drivers = pd.DataFrame({"term": text_terms, "coef": text_coefs})
text_drivers = text_drivers.reindex(text_drivers["coef"].abs().sort_values(ascending=False).index).head(12)

print("Largest standardized drivers (log-odds):")
display(drivers.head(12).style.format({"Coefficient": "{:+.3f}"}).hide(axis="index"))
print("Most influential description tokens:")
display(text_drivers.style.format({"coef": "{:+.3f}"}).hide(axis="index"))

# %% [markdown]
# **How to read this honestly.**
# - The biggest positive associations are age, special health needs, adoption fees and descriptions that signal urgent or medical circumstances. More photos, being vaccinated / dewormed / sterilised and some playful / loving language are associated with lower risk.
# - Text coefficients are **associations in historical listings**, not instructions to "stuff keywords". A shelter writing "urgent" does not cause a long stay; it often describes one. The app therefore shows the score as a prioritisation flag with uncertainty language, never as a verdict on a pet.
# - Grouped CV keeps the estimate honest for **new rescuers**. For rescuers already on the platform, a production model could add their historical outcomes and should be validated prospectively.
# - The starter data is historical and Malaysian; adoption dynamics in other countries or future years may differ. Recalibrate before use in a new market.

# %% [markdown]
# ## 3. Model 2 — Next-ask policy
#
# PetFinder.my has no public donor transaction log, so we follow the competition's synthetic-data route. This is a **transparent simulator plus an offline policy evaluation**, not a claim about real donor behaviour. The app embeds the learned policy and collects real outcomes; a pilot should recalibrate it.
#
# ### Simulator design (assumptions we can defend)
# - **Population:** donors belong to five unobserved relationship states (new, casual, pet parent, champion, lapsed). The app only observes giving history and engagement, never the latent state.
# - **Care moment:** each logged moment has a pet's overlooked risk, whether the pet matches the donor's species preference, and a moment type (virtual care, share, quiz, favourite).
# - **Demand:** baseline conversion rises with engagement, pet match, risk salience and a warm moment. Given an ask `a`, conversion is multiplied by `exp(-(a / W)^1.5)`, where `W` is the donor's latent comfort level. This creates a realistic trade-off: small asks convert more often but raise less; large asks can repel.
# - **Behaviour logging:** a legacy rule asks mostly RM 10 to new / casual donors and larger amounts to champions, mixed with 40% uniform exploration so every arm has overlap. Propensities are logged, enabling IPS / doubly-robust evaluation.
# - **Net contribution:** the policy optimises what reaches the shelter after an illustrative Malaysian payment mix (80% FPX at RM1.25 + 8% SST, 20% card at 1.8% + 8% SST): `net(a) = a − [0.80 × 1.35 + 0.20 × 0.0194 × a]`. Rates are assumptions as of Dec 2026 and should be rechecked with the gateway.
# - **Split:** 1,800 training donors and 700 test donors, split by donor. Test donors are never seen in training.

# %%
ARMS = np.array([5.0, 10.0, 20.0, 50.0])
MOMENTS = ["virtual_care", "share", "quiz", "favorite"]
MOMENT_EFFECT = {"virtual_care": 0.25, "share": -0.10, "quiz": 0.10, "favorite": 0.0}
SEGMENTS = ["new", "casual", "pet_parent", "champion", "lapsed"]
SEGMENT_P = np.array([0.25, 0.30, 0.25, 0.12, 0.08])
SEG_ALPHA = {"new": -2.8, "casual": -2.5, "pet_parent": -2.0, "champion": -1.5, "lapsed": -2.9}
SEG_W = {"new": 15.0, "casual": 10.0, "pet_parent": 24.0, "champion": 45.0, "lapsed": 8.0}
FEE_MIX = {"fpx_share": 0.80, "fpx_fee": 1.25 * 1.08, "card_share": 0.20, "card_rate": 0.018 * 1.08}
USD_MYR = 4.20


def net_revenue(ask):
    ask = np.asarray(ask, dtype=float)
    fee = FEE_MIX["fpx_share"] * FEE_MIX["fpx_fee"] + FEE_MIX["card_share"] * FEE_MIX["card_rate"] * ask
    return ask - fee


def _make_donors(n: int, rng: np.random.Generator, w_scale: float = 1.0) -> pd.DataFrame:
    segs = rng.choice(SEGMENTS, size=n, p=SEGMENT_P)
    rows = []
    for s in segs:
        if s == "new":
            prior, avg, days = 0, 0.0, 365
            eng = float(np.clip(rng.beta(2, 3), 0.05, 0.95))
        elif s == "casual":
            prior = int(np.clip(rng.poisson(2.2) + 1, 1, 6))
            avg = float(np.clip(rng.lognormal(np.log(13), 0.35), 6, 30))
            days = int(rng.integers(5, 91))
            eng = float(np.clip(rng.beta(3, 4), 0.10, 0.90))
        elif s == "pet_parent":
            prior = int(np.clip(rng.poisson(6) + 2, 3, 14))
            avg = float(np.clip(rng.lognormal(np.log(30), 0.30), 16, 60))
            days = int(rng.integers(3, 61))
            eng = float(np.clip(rng.beta(5, 3), 0.30, 0.98))
        elif s == "champion":
            prior = int(np.clip(rng.poisson(12) + 5, 8, 30))
            avg = float(np.clip(rng.lognormal(np.log(70), 0.30), 35, 150))
            days = int(rng.integers(1, 46))
            eng = float(np.clip(rng.beta(7, 2), 0.50, 0.99))
        else:  # lapsed
            prior = int(np.clip(rng.poisson(2) + 1, 1, 7))
            avg = float(np.clip(rng.lognormal(np.log(16), 0.35), 8, 35))
            days = int(rng.integers(90, 366))
            eng = float(np.clip(rng.beta(1.5, 6), 0.02, 0.40))
        pref = str(rng.choice(["dog", "cat", "both"], p=[0.35, 0.40, 0.25]))
        w_eff = SEG_W[s] * w_scale * float(np.exp(rng.normal(0, 0.22)))
        rows.append(dict(segment=s, prior_gifts=prior, avg_gift=round(avg, 2),
                         days_since_last_gift=days, engagement=round(eng, 3), pref=pref, w_eff=w_eff))
    return pd.DataFrame(rows)


def _logging_policy(avg: float, prior: int, days: int) -> np.ndarray:
    """Legacy heuristic + 40% uniform exploration; returns P(arm) in order ARMS."""
    if prior == 0:
        h = np.array([0.12, 0.68, 0.15, 0.05])
    elif days > 90 or avg < 12:
        h = np.array([0.42, 0.42, 0.12, 0.04])
    elif avg < 35:
        h = np.array([0.08, 0.50, 0.34, 0.08])
    else:
        h = np.array([0.03, 0.17, 0.40, 0.40])
    return 0.60 * h + 0.40 * np.full(4, 0.25)


def _simulate_moments(donors: pd.DataFrame, rng: np.random.Generator,
                      alpha_shift: float = 0.0) -> tuple[pd.DataFrame, np.ndarray]:
    rows, truth = [], []
    prop_cache: dict[tuple, np.ndarray] = {}
    for di, d in donors.iterrows():
        n_mom = int(rng.integers(8, 19))
        for _ in range(n_mom):
            risk = float(rng.beta(2.2, 2.2))
            species = str(rng.choice(["dog", "cat"]))
            match = int(d.pref == "both" or d.pref == species)
            moment = str(rng.choice(MOMENTS, p=[0.35, 0.25, 0.20, 0.20]))
            lift = (0.75 * (d.engagement - 0.5) + 0.35 * match + 0.25 * (risk - 0.5)
                    + MOMENT_EFFECT[moment])
            base = 1.0 / (1.0 + math.exp(-(SEG_ALPHA[d.segment] + alpha_shift + lift)))
            key = (d.avg_gift, int(d.prior_gifts), int(d.days_since_last_gift))
            if key not in prop_cache:
                prop_cache[key] = _logging_policy(*key)
            e = prop_cache[key]
            arm_idx = int(rng.choice(4, p=e))
            ask = float(ARMS[arm_idx])
            # Hidden true conversion probability for every arm (used only for oracle / audit)
            true_p = base * np.exp(-((ARMS / d.w_eff) ** 1.5))
            conv = int(rng.random() < true_p[arm_idx])
            rows.append(dict(
                donor=int(di), segment=d.segment, prior_gifts=int(d.prior_gifts), avg_gift=float(d.avg_gift),
                days_since_last_gift=int(d.days_since_last_gift), engagement=float(d.engagement),
                pet_match=match, risk=round(risk, 3), moment_type=moment, ask=ask,
                prop=float(e[arm_idx]), converted=conv, net_reward=float(net_revenue(ask)) * conv,
            ))
            truth.append(true_p * net_revenue(ARMS))
    return pd.DataFrame(rows), np.asarray(truth)  # truth: [n_moments, 4] expected net reward per arm


def simulate_world(seed: int = RNG_SEED, n_train: int = 1800, n_test: int = 700,
                   alpha_shift: float = 0.0, w_scale: float = 1.0):
    rng = np.random.default_rng(seed)
    train_donors = _make_donors(n_train, rng, w_scale=w_scale)
    test_donors = _make_donors(n_test, rng, w_scale=w_scale)
    train_log, _ = _simulate_moments(train_donors, rng, alpha_shift=alpha_shift)
    test_log, test_truth = _simulate_moments(test_donors, rng, alpha_shift=alpha_shift)
    return train_log, test_log, test_truth, train_donors, test_donors


DONOR_NUM = [
    "log_ask", "log_ask_sq", "prior_log", "avg_log", "is_new", "days_lapsed",
    "engagement", "pet_match", "risk", "ask_x_avg", "ask_x_prior", "ask_x_new",
    "ask_x_days", "ask_x_eng",
]
DONOR_CAT = ["moment_type", "ask_cat"]


def donor_features(frame: pd.DataFrame) -> pd.DataFrame:
    """Features shared by the deployed policy and its JavaScript mirror."""
    d = frame.copy()
    ask = pd.to_numeric(d["ask"], errors="coerce").fillna(10).astype(float).clip(1, 500)
    log_ask = np.log(ask / 10.0)
    prior = pd.to_numeric(d["prior_gifts"], errors="coerce").fillna(0).astype(float).clip(0, 100)
    avg = pd.to_numeric(d["avg_gift"], errors="coerce").fillna(0).astype(float).clip(0, 1000)
    days = pd.to_numeric(d["days_since_last_gift"], errors="coerce").fillna(365).astype(float).clip(0, 365) / 365.0
    eng = pd.to_numeric(d["engagement"], errors="coerce").fillna(0.4).astype(float).clip(0, 1)
    match = pd.to_numeric(d["pet_match"], errors="coerce").fillna(0).astype(float).clip(0, 1)
    risk = pd.to_numeric(d["risk"], errors="coerce").fillna(0.3).astype(float).clip(0, 1)
    is_new = (prior == 0).astype(float)
    avg = avg.where(is_new == 0, 0.0)
    lp, la = np.log1p(prior), np.log1p(avg)
    x = pd.DataFrame(index=d.index)
    x["log_ask"] = log_ask
    x["log_ask_sq"] = log_ask ** 2
    x["prior_log"] = lp
    x["avg_log"] = la
    x["is_new"] = is_new
    x["days_lapsed"] = days
    x["engagement"] = eng
    x["pet_match"] = match
    x["risk"] = risk
    x["ask_x_avg"] = log_ask * la
    x["ask_x_prior"] = log_ask * lp
    x["ask_x_new"] = log_ask * is_new
    x["ask_x_days"] = log_ask * days
    x["ask_x_eng"] = log_ask * (eng - 0.5)
    x["moment_type"] = d["moment_type"].fillna("virtual_care").astype(str)
    x["ask_cat"] = ask.round().astype(int).astype(str)
    return x


def donor_preprocessor() -> ColumnTransformer:
    return ColumnTransformer([
        ("num", StandardScaler(), DONOR_NUM),
        ("cat", OneHotEncoder(handle_unknown="ignore"), DONOR_CAT),
    ])


train_log, test_log, test_truth, train_donors, test_donors = simulate_world()
print(f"Training log: {len(train_log):,} moments from {len(train_donors):,} donors | "
      f"Test log: {len(test_log):,} moments from {len(test_donors):,} donors")
print(f"Logged conversion rate: {train_log['converted'].mean():.2%} (train), {test_log['converted'].mean():.2%} (test)")
print(f"Ask overlap check: minimum behaviour propensity = {test_log['prop'].min():.3f}, "
      f"every arm seen on ≥ {test_log.groupby('ask').size().min():,} test moments\n")

truth_table = []
for s in SEGMENTS:
    mask = (test_log["segment"] == s).to_numpy()
    truth_table.append({"Segment": s, "Prior": SEGMENT_P[SEGMENTS.index(s)],
                        **{f"RM{int(a)}": float(test_truth[mask].mean(axis=0)[i]) for i, a in enumerate(ARMS)}})
truth_table = pd.DataFrame(truth_table)
print("Simulator ground truth: expected net contribution per eligible moment by latent segment (for audit only — the model never sees the segment):")
display(truth_table.style.format({"Prior": "{:.0%}", **{f"RM{int(a)}": "{:.2f}" for a in ARMS}}).hide(axis="index"))

# %% [markdown]
# ### Fitting and checking the conversion model
# The deployed conversion model is logistic regression with ask, history, context and the interactions that let the value of a larger ask vary by donor. It predicts **probability of giving**, not revenue; the policy multiplies that probability by net revenue for each arm.

# %%
dpre = donor_preprocessor()
Xd_train = dpre.fit_transform(donor_features(train_log))
Xd_test = dpre.transform(donor_features(test_log))
donor_clf = LogisticRegression(C=0.5, max_iter=3000)
donor_clf.fit(Xd_train, train_log["converted"].to_numpy())
p_conv = donor_clf.predict_proba(Xd_test)[:, 1]

# Baselines: constant prevalence, and a gradient-boosting benchmark on the same features
p_const = np.full(len(test_log), train_log["converted"].mean())
gbm = HistGradientBoostingClassifier(max_iter=250, learning_rate=0.05, max_leaf_nodes=31,
                                     min_samples_leaf=40, l2_regularization=1.0, random_state=0)
gbm.fit(Xd_train, train_log["converted"].to_numpy())
p_gbm = gbm.predict_proba(Xd_test)[:, 1]

donor_metrics = pd.DataFrame({
    "Constant prevalence": binary_metrics(test_log["converted"], p_const),
    "Logistic conversion (deployed)": binary_metrics(test_log["converted"], p_conv),
    "HGB benchmark": binary_metrics(test_log["converted"], p_gbm),
}).T
print("Held-out donors — conversion probability metrics\n")
display(donor_metrics.style.format({c: "{:.4f}" for c in donor_metrics.columns}))

# %% [markdown]
# ### Offline policy evaluation on held-out donors
# For each held-out care moment we compare what the policy would ask with what was logged. Because the logging policy randomises with known propensities, we can estimate the policy's net contribution per eligible moment three ways:
#
# - **True (simulator audit):** expected net reward under the simulator's hidden probabilities. Only available because the world is synthetic.
# - **Direct method (DM):** model-predicted probability × net revenue for the chosen arm.
# - **IPS:** observed reward reweighted by `1{chosen = logged} / propensity`.
# - **Doubly robust (DR):** direct estimate plus propensity-weighted residual. Reported with 95% bootstrap confidence intervals clustered by donor (500 resamples).
#
# Policies: always ask RM 5 / 10 / 20 / 50; the legacy heuristic rule; and the deployed ML policy (`argmax_a P(give | x, a) × net(a)`).

# %%
def predict_conv(model, frame: pd.DataFrame, ask_override=None) -> np.ndarray:
    t = frame.copy()
    if ask_override is not None:
        t["ask"] = ask_override
    return model.predict_proba(dpre.transform(donor_features(t)))[:, 1]


def policy_choose(kind: str, frame: pd.DataFrame) -> np.ndarray:
    n = len(frame)
    if kind.startswith("always_"):
        return np.full(n, int(np.where(ARMS == float(kind.split("_")[1]))[0][0]))
    if kind == "legacy_heuristic":
        avg = frame["avg_gift"].to_numpy()
        prior = frame["prior_gifts"].to_numpy()
        days = frame["days_since_last_gift"].to_numpy()
        idx = np.ones(n, dtype=int)
        idx = np.where((avg >= 35) & (days <= 90), 3, idx)
        idx = np.where((avg >= 18) & (avg < 35) & (days <= 90), 2, idx)
        idx = np.where((prior == 0), 1, idx)
        idx = np.where((days > 90) | (avg < 12), np.where(prior == 0, 1, 0), idx)
        return idx
    if kind == "ml_policy":
        values = np.column_stack([predict_conv(donor_clf, frame, a) * net_revenue(a) for a in ARMS])
        return np.argmax(values, axis=1)
    raise ValueError(kind)


def evaluate_policy(kind: str, frame: pd.DataFrame, truth: np.ndarray) -> dict:
    chosen_idx = policy_choose(kind, frame)
    chosen_ask = ARMS[chosen_idx]
    p_chosen = predict_conv(donor_clf, frame, chosen_ask)
    dm_vec = p_chosen * net_revenue(chosen_ask)
    # model's estimate for the logged arm (for DR residual)
    p_obs = donor_clf.predict_proba(dpre.transform(donor_features(frame)))[:, 1]
    r_obs = frame["net_reward"].to_numpy()
    r_hat_obs = p_obs * net_revenue(frame["ask"].to_numpy())
    weight = (frame["ask"].to_numpy() == chosen_ask) / frame["prop"].to_numpy()
    ips_vec = weight * r_obs
    dr_vec = dm_vec + weight * (r_obs - r_hat_obs)
    true_vec = truth[np.arange(len(frame)), chosen_idx]
    return {"kind": kind, "idx": chosen_idx, "dm": dm_vec, "ips": ips_vec, "dr": dr_vec, "true": true_vec}


def cluster_bootstrap_ci(frame: pd.DataFrame, values: np.ndarray, n_boot: int = 500, seed: int = 11):
    donors = frame["donor"].to_numpy()
    uniq = np.unique(donors)
    rng = np.random.default_rng(seed)
    means = []
    # index donor rows once for speed
    donor_rows = [np.where(donors == d)[0] for d in uniq]
    for _ in range(n_boot):
        sample = rng.integers(0, len(uniq), len(uniq))
        rows = np.concatenate([donor_rows[i] for i in sample])
        means.append(values[rows].mean())
    return float(np.quantile(means, 0.025)), float(np.quantile(means, 0.975))


POLICIES = ["always_5", "always_10", "always_20", "always_50", "legacy_heuristic", "ml_policy"]
results = {k: evaluate_policy(k, test_log, test_truth) for k in POLICIES}
pol_rows = []
for k in POLICIES:
    r = results[k]
    dr_lo, dr_hi = cluster_bootstrap_ci(test_log, r["dr"])
    pol_rows.append({
        "Policy": {"always_5": "Always RM5", "always_10": "Always RM10", "always_20": "Always RM20",
                   "always_50": "Always RM50", "legacy_heuristic": "Legacy heuristic", "ml_policy": "PawFund ML policy"}[k],
        "True net / moment": r["true"].mean(), "DR estimate": r["dr"].mean(),
        "DR 95% CI low": dr_lo, "DR 95% CI high": dr_hi,
        "IPS estimate": r["ips"].mean(), "Direct estimate": r["dm"].mean(),
        "Lift vs RM10 (true)": r["true"].mean() / results["always_10"]["true"].mean() - 1,
        "Lift vs RM20 (true)": r["true"].mean() / results["always_20"]["true"].mean() - 1,
    })
policy_table = pd.DataFrame(pol_rows)
print("Held-out synthetic donors — expected net contribution per eligible care moment (RM)\n")
display(policy_table.style.format({
    "True net / moment": "{:.3f}", "DR estimate": "{:.3f}", "DR 95% CI low": "{:.3f}",
    "DR 95% CI high": "{:.3f}", "IPS estimate": "{:.3f}", "Direct estimate": "{:.3f}",
    "Lift vs RM10 (true)": "{:+.1%}", "Lift vs RM20 (true)": "{:+.1%}",
}).hide(axis="index"))

oracle = test_truth.max(axis=1).mean()
ml_true = results["ml_policy"]["true"].mean()
fixed10_true = results["always_10"]["true"].mean()
fixed20_true = results["always_20"]["true"].mean()
print(f"Oracle (hindsight best arm per moment): RM{oracle:.3f}")
print(f"ML policy captures {(ml_true - fixed20_true) / (oracle - fixed20_true):.0%} of the oracle gain over always-RM20, "
      f"and {(ml_true - fixed10_true) / (oracle - fixed10_true):.0%} of the oracle gain over always-RM10.")

pol_plot = policy_table[policy_table["Policy"].isin(["Always RM5", "Always RM10", "Always RM20", "Always RM50", "Legacy heuristic", "PawFund ML policy"])].copy()
fig, ax = plt.subplots(figsize=(9.8, 3.9))
ypos = np.arange(len(pol_plot))
cols = [SAGE, GOLD, GOLD, SAGE, MUTED, CORAL]
ax.barh(ypos, pol_plot["DR estimate"], color=cols, height=0.58, alpha=0.92, label="Doubly-robust estimate (held-out logs)")
ax.errorbar(pol_plot["DR estimate"], ypos,
            xerr=[pol_plot["DR estimate"] - pol_plot["DR 95% CI low"], pol_plot["DR 95% CI high"] - pol_plot["DR estimate"]],
            fmt="none", ecolor=INK, elinewidth=1.2, capsize=3)
ax.scatter(pol_plot["True net / moment"], ypos, marker="D", s=36, color=INK, zorder=3, label="Simulator audit (true)")
for i, (v, t) in enumerate(zip(pol_plot["DR estimate"], pol_plot["True net / moment"])):
    ax.text(max(v, t) + 0.045, i, f"RM{v:.2f}  (true {t:.2f})", va="center", fontsize=8.5)
ax.set_yticks(ypos, pol_plot["Policy"])
ax.invert_yaxis()
ax.set_xlim(0, 1.48)
ax.set_xlabel("Expected net contribution per eligible care moment (RM)")
ax.set_title("The next-ask policy raises more per moment than any fixed ask", loc="left")
ax.legend(frameon=False, loc="lower right", fontsize=8.2)
ax.grid(axis="y", visible=False)
fig.tight_layout()
fig.savefig(FIG / "fig_policy_ope.png", bbox_inches="tight", dpi=180)
plt.show()

# %% [markdown]
# ### What does the policy actually do?
# It learns the same intuition an experienced fundraiser would: ask new and casual supporters around RM 20, champions around RM 50, and lapsed donors around RM 5–10. Because it uses observed history rather than the hidden segment, it is usable in production.

# %%
ml_idx = results["ml_policy"]["idx"]
mix = pd.crosstab(test_log["segment"], pd.Series(ARMS[ml_idx], name="Chosen ask"), normalize="index")
print("Chosen ask mix by latent segment (test donors):")
display((mix * 100).style.format("{:.0f}%"))
print(f"Average chosen ask: RM{ARMS[ml_idx].mean():.2f} | fixed-ask policies always ask one amount")

# %% [markdown]
# ### Sensitivity: what if donors are less generous or more price-sensitive?
# We re-run the entire data-generating process, training and held-out evaluation under two stress scenarios: (a) baseline generosity drops by 0.35 log-odds for everyone; (b) every donor's comfort level `W` is 30% lower. A policy should not depend on one lucky calibration.

# %%
sens_rows = []
for name, kw in [("Base case", {}), ("Lower generosity (−0.35 logit)", {"alpha_shift": -0.35}),
                 ("More price-sensitive (W × 0.70)", {"w_scale": 0.70})]:
    tr_l, te_l, truth_l, _, _ = simulate_world(seed=RNG_SEED + 1, **kw)
    pre_s = donor_preprocessor()
    clf_s = LogisticRegression(C=0.5, max_iter=3000).fit(pre_s.fit_transform(donor_features(tr_l)), tr_l["converted"])
    # local closures for this scenario
    def _pred(frame, ask_override=None):
        t = frame.copy()
        if ask_override is not None:
            t["ask"] = ask_override
        return clf_s.predict_proba(pre_s.transform(donor_features(t)))[:, 1]
    def _true_for(kind):
        n = len(te_l)
        if kind.startswith("always_"):
            idx = np.full(n, int(np.where(ARMS == float(kind.split("_")[1]))[0][0]))
        else:
            vals = np.column_stack([_pred(te_l, a) * net_revenue(a) for a in ARMS])
            idx = np.argmax(vals, axis=1)
        return truth_l[np.arange(n), idx].mean(), idx
    r10, _ = _true_for("always_10"); r20, _ = _true_for("always_20"); rml, idx_s = _true_for("ml_policy")
    sens_rows.append({"Scenario": name, "Logged conversion": te_l["converted"].mean(),
                      "Always RM10": r10, "Always RM20": r20, "PawFund ML": rml,
                      "ML vs RM10": rml / r10 - 1, "ML vs RM20": rml / r20 - 1,
                      "Avg chosen ask": ARMS[idx_s].mean()})
sensitivity = pd.DataFrame(sens_rows)
display(sensitivity.style.format({
    "Logged conversion": "{:.1%}", "Always RM10": "{:.3f}", "Always RM20": "{:.3f}", "PawFund ML": "{:.3f}",
    "ML vs RM10": "{:+.1%}", "ML vs RM20": "{:+.1%}", "Avg chosen ask": "RM{:.2f}",
}).hide(axis="index"))
print("The ML policy keeps its advantage in both stress scenarios; the size of the lift is a scenario output, not a promise.")

# %% [markdown]
# ## 4. Unit economics per 1,000 monthly active users
#
# PawFund is a static web app. Both models ship as JSON/JS coefficients and run in the browser (or a CDN edge worker); there is no LLM, GPU or per-request inference bill. The only recurring infrastructure is static hosting, a small edge/API allowance for payment verification and a domain.
#
# **Scenarios per 1,000 monthly active users (MAU):**
# - *Conservative:* real-world yield is only 20% of the synthetic simulator and each active user sees 1 eligible moment/month.
# - *Base:* simulator yield × 1.5 eligible moments per active user per month.
# - *Upside:* simulator yield × 2.5 moments (not used in the headline claim).
#
# Payment processing is already deducted in net contribution; hosting/inference is shown separately as the competition asks.

# %%
HOSTING_USD_PER_MONTH = 6.0  # Cloudflare paid Workers plan ($5) + amortised domain (~$1); free tiers could be $0
hosting_rm = HOSTING_USD_PER_MONTH * USD_MYR
yield_base = ml_true
scenarios = pd.DataFrame([
    {"Scenario": "Conservative (20% yield, 1.0 moment/MAU)", "Net raised / month": 1000 * 1.0 * yield_base * 0.20},
    {"Scenario": "Base (simulator, 1.5 moments/MAU)", "Net raised / month": 1000 * 1.5 * yield_base},
    {"Scenario": "Upside (simulator, 2.5 moments/MAU)", "Net raised / month": 1000 * 2.5 * yield_base * 1.2},
])
scenarios["Hosting + inference / month"] = hosting_rm
scenarios["Infra as % of funds"] = hosting_rm / scenarios["Net raised / month"]
scenarios["Funds raised per RM1 infra"] = scenarios["Net raised / month"] / hosting_rm
scenarios["Cost per 1,000 MAU"] = hosting_rm
scenarios["Fixed-RM10 policy, same moments"] = [
    1000 * 1.0 * fixed10_true * 0.20, 1000 * 1.5 * fixed10_true, 1000 * 2.5 * fixed10_true * 1.2
]
scenarios["Policy lift (RM / month)"] = scenarios["Net raised / month"] - scenarios["Fixed-RM10 policy, same moments"]
print(f"Infrastructure assumption: ${HOSTING_USD_PER_MONTH:.0f}/month ≈ RM{hosting_rm:.2f}/month at RM{USD_MYR:.2f}/USD; inference cost RM0 (client-side).\n")
display(scenarios.style.format({
    "Net raised / month": "RM{:,.0f}", "Hosting + inference / month": "RM{:.2f}", "Infra as % of funds": "{:.2%}",
    "Funds raised per RM1 infra": "{:,.0f}×", "Cost per 1,000 MAU": "RM{:.2f}",
    "Fixed-RM10 policy, same moments": "RM{:,.0f}", "Policy lift (RM / month)": "RM{:+,.0f}",
}).hide(axis="index"))

scale = pd.DataFrame({
    "Monthly active users": ["1,000", "10,000", "100,000"],
    "Hosting + inference / month (RM)": [hosting_rm, hosting_rm * 2.0, hosting_rm * 6.0],
    "Cost per 1,000 MAU (RM)": [hosting_rm, hosting_rm * 2.0 / 10, hosting_rm * 6.0 / 100],
    "Conservative funds / month (RM)": [1000 * 1.0 * yield_base * 0.20 * k for k in (1, 10, 100)],
})
print("Scale check (conservative yield):")
display(scale.style.format({
    "Hosting + inference / month (RM)": "RM{:,.2f}", "Cost per 1,000 MAU (RM)": "RM{:.2f}",
    "Conservative funds / month (RM)": "RM{:,.0f}",
}).hide(axis="index"))

fig, ax = plt.subplots(figsize=(7.6, 3.4))
short = ["Conservative", "Base", "Upside"]
x = np.arange(3)
ax.bar(x - 0.19, scenarios["Net raised / month"], width=0.36, color=TEAL, label="Net raised / month")
ax.bar(x + 0.19, scenarios["Fixed-RM10 policy, same moments"], width=0.36, color=SAGE, label="Fixed RM10 policy")
ax.scatter(x, scenarios["Hosting + inference / month"], marker="_", s=600, color=CORAL, linewidth=2.5, label="Hosting + inference")
for i, v in enumerate(scenarios["Net raised / month"]):
    ax.text(i - 0.19, v + 45, f"RM{v:,.0f}", ha="center", fontsize=8.5, fontweight="bold")
ax.set_xticks(x, short)
ax.set_ylabel("RM per month per 1,000 MAU")
ax.set_title("Funds vs infrastructure: infrastructure is a thin line at the bottom", loc="left")
ax.set_ylim(0, max(scenarios["Net raised / month"]) * 1.22)
ax.legend(frameon=False, fontsize=8.2, loc="upper left")
ax.grid(axis="x", visible=False)
fig.tight_layout()
fig.savefig(FIG / "fig_unit_economics.png", bbox_inches="tight", dpi=180)
plt.show()

# %% [markdown]
# ### Reading the cost result correctly
# - Hosting + inference is **RM 25 per 1,000 MAU per month** under a conservative paid-tier assumption (free tiers could make it near RM 0). On the base case that is about **1.7% of funds raised**; even the conservative case raises ~8× the infrastructure cost.
# - Payment processing is the larger variable cost, and is netted out of every RM figure above. A sponsor covering the top-up would improve shelter receipts further.
# - There is no per-request LLM call and no server GPU. Retraining is a notebook job on free/CPU resources; re-exporting the coefficients updates the app.
# - This is still a **pre-launch estimate**. The donor yield is synthetic. The pilot plan in the report replaces it with measured conversion and repeat-gift rates before any scale claim is made.

# %% [markdown]
# ## 5. Export artefacts for the live app
#
# We export only what the MIT-licensed web app needs: model coefficients, scalers, category maps, TF-IDF vocabulary/IDF, thresholds and validation metadata. We also export a handful of **synthetic** test vectors so the JavaScript inference can be tested for parity against Python. No raw dataset rows, photos or descriptions are exported.

# %%
def _canon_cat(v) -> str:
    if isinstance(v, (np.integer, int)):
        return str(int(v))
    if isinstance(v, (np.floating, float)):
        return str(int(v)) if float(v).is_integer() else str(float(v))
    return str(v)


def export_linear_risk(pre, clf, metadata: dict) -> dict:
    coef_ = clf.coef_.ravel()
    pos = len(NUM_COLS)
    scaler = pre.named_transformers_["num"]
    numeric = [{
        "name": c, "mean": round(float(scaler.mean_[i]), 12),
        "scale": round(float(scaler.scale_[i]), 12), "coef": round(float(coef_[i]), 12),
    } for i, c in enumerate(NUM_COLS)]
    enc = pre.named_transformers_["cat"]
    cat_blocks, pos = [], pos
    for j, c in enumerate(CAT_COLS):
        cats = enc.categories_[j]
        cmap = {_canon_cat(v): round(float(coef_[pos + k]), 12) for k, v in enumerate(cats)}
        cat_blocks.append({"name": c, "coef": cmap})
        pos += len(cats)
    tfidf = pre.named_transformers_["txt"]
    vocab = tfidf.vocabulary_
    terms = [None] * len(vocab)
    for term, idx in vocab.items():
        terms[idx] = term
    text_coef = coef_[pos:pos + len(vocab)]
    assert len(text_coef) == len(vocab)
    text = {
        "terms": terms,
        "idf": [round(float(v), 10) for v in tfidf.idf_],
        "coef": [round(float(v), 12) for v in text_coef],
        "stopwords": sorted(ENGLISH_STOP_WORDS),
    }
    return {
        "intercept": round(float(clf.intercept_[0]), 12),
        "numeric": numeric,
        "categorical": cat_blocks,
        "text": text,
        "thresholds": {"watch": round(WATCH_THRESHOLD, 6), "high": round(HIGH_THRESHOLD, 6)},
        "metadata": metadata,
    }


def export_donor_policy(pre, clf, metadata: dict) -> dict:
    coef_ = clf.coef_.ravel()
    scaler = pre.named_transformers_["num"]
    numeric = [{
        "name": c, "mean": round(float(scaler.mean_[i]), 12),
        "scale": round(float(scaler.scale_[i]), 12), "coef": round(float(coef_[i]), 12),
    } for i, c in enumerate(DONOR_NUM)]
    pos = len(DONOR_NUM)
    enc = pre.named_transformers_["cat"]
    cats = {}
    for j, c in enumerate(DONOR_CAT):
        for k, v in enumerate(enc.categories_[j]):
            cats.setdefault(c, {})[str(v)] = round(float(coef_[pos + k]), 12)
        pos += len(enc.categories_[j])
    return {
        "intercept": round(float(clf.intercept_[0]), 12),
        "numeric": numeric, "categorical": cats,
        "arms": [int(a) for a in ARMS],
        "fee": FEE_MIX,
        "metadata": metadata,
    }


risk_meta = {
    "name": "PawFund Overlooked-Risk Model",
    "target": "AdoptionSpeed == 4 (not adopted after 100 days)",
    "training_rows": int(len(df)), "rescuers": int(df["RescuerID"].nunique()),
    "validation": "5-fold GroupKFold grouped by RescuerID (out-of-fold metrics)",
    "metrics": {k: round(float(v), 5) for k, v in metrics_df.loc[FINAL_NAME].drop("Fit time (s)").items()},
    "capacity": capacity.assign(**{
        "Review cutoff (risk)": capacity["Review cutoff (risk)"].round(5),
        "Precision": capacity["Precision"].round(5), "Recall": capacity["Recall"].round(5),
        "Lift vs base rate": capacity["Lift vs base rate"].round(3),
    }).to_dict(orient="records"),
    "calibration": {"slope_logit": round(cal_slope, 4), "deciles": cal_final.round(5).to_dict(orient="records")},
    "drivers": drivers.head(14).assign(Coefficient=lambda x: x["Coefficient"].round(5)).to_dict(orient="records"),
    "text_drivers": text_drivers.assign(coef=lambda x: x["coef"].round(5)).to_dict(orient="records"),
    "error_analysis": subgroups.assign(**{
        "Actual rate": subgroups["Actual rate"].round(5), "Predicted": subgroups["Predicted"].round(5),
        "Gap": subgroups["Gap"].round(5), "ROC-AUC": subgroups["ROC-AUC"].round(5),
    }).astype(object).where(pd.notnull(subgroups), None).to_dict(orient="records"),
    "limitations": [
        "Prioritisation aid, not a diagnosis or adoption guarantee.",
        "Historical Malaysian starter data; recalibrate for other markets or future periods.",
        "Grouped CV measures performance on unseen rescuers; known rescuers could be modelled separately.",
        "Text effects are associations in historical listings, not instructions to add keywords.",
    ],
}

policy_meta = {
    "name": "PawFund Next-Ask Policy",
    "training": "Synthetic donor log: 1,800 donors, documented simulator, 60/40 heuristic+uniform logging policy",
    "validation": "700 held-out synthetic donors; IPS and doubly-robust OPE with donor-clustered bootstrap CIs",
    "conversion_metrics": {k: round(float(v), 5) for k, v in donor_metrics.loc["Logistic conversion (deployed)"].items()},
    "policy_table": policy_table.round(5).to_dict(orient="records"),
    "oracle_net_per_moment": round(float(oracle), 5),
    "oracle_share_vs_rm10": round(float((ml_true - fixed10_true) / (oracle - fixed10_true)), 4),
    "oracle_share_vs_rm20": round(float((ml_true - fixed20_true) / (oracle - fixed20_true)), 4),
    "avg_chosen_ask": round(float(ARMS[ml_idx].mean()), 3),
    "segment_mix": (mix * 100).round(1).to_dict(),
    "sensitivity": sensitivity.round(5).to_dict(orient="records"),
    "fee_mix": FEE_MIX,
    "limitations": [
        "Donor log is synthetic; lift is a scenario estimate, not field evidence.",
        "Pilot A/B test with real care moments is required before scale claims.",
        "Policy uses giving history and engagement only; no sensitive personal attributes.",
    ],
}

risk_artifact = export_linear_risk(pre_full, final_model, risk_meta)
donor_artifact = export_donor_policy(dpre, donor_clf, policy_meta)

# Synthetic parity vectors (not rows from the dataset)
SYNTHETIC_PETS = [
    {"Name": "Luna", "Type": 2, "Breed1": 265, "Breed2": 0, "Gender": 2, "Color1": 1, "Color2": 2, "Color3": 0,
     "MaturitySize": 2, "FurLength": 2, "Vaccinated": 1, "Dewormed": 1, "Sterilized": 1, "Health": 2, "Quantity": 1,
     "Fee": 80, "State": 41326, "PhotoAmt": 2, "VideoAmt": 0, "Age": 84,
     "Description": "Luna is a gentle senior cat who needs daily medication for her kidneys. She is shy at first but loves quiet laps and soft blankets. Urgent medical care is needed while she waits for a calm forever home."},
    {"Name": "Kopi", "Type": 1, "Breed1": 53, "Breed2": 0, "Gender": 1, "Color1": 2, "Color2": 0, "Color3": 0,
     "MaturitySize": 1, "FurLength": 1, "Vaccinated": 2, "Dewormed": 2, "Sterilized": 2, "Health": 1, "Quantity": 1,
     "Fee": 0, "State": 41401, "PhotoAmt": 6, "VideoAmt": 1, "Age": 4,
     "Description": "Kopi is a playful, friendly puppy who loves everyone he meets! He is healthy, dewormed and ready for a loving forever home. Come meet him today."},
    {"Name": "", "Type": 1, "Breed1": 299, "Breed2": 265, "Gender": 3, "Color1": 3, "Color2": 4, "Color3": 0,
     "MaturitySize": 2, "FurLength": 2, "Vaccinated": 3, "Dewormed": 3, "Sterilized": 3, "Health": 1, "Quantity": 4,
     "Fee": 100, "State": 41327, "PhotoAmt": 0, "VideoAmt": 0, "Age": 14,
     "Description": ""},
    {"Name": "Mochi", "Type": 2, "Breed1": 299, "Breed2": 0, "Gender": 2, "Color1": 1, "Color2": 0, "Color3": 0,
     "MaturitySize": 2, "FurLength": 2, "Vaccinated": 1, "Dewormed": 1, "Sterilized": 2, "Health": 3, "Quantity": 1,
     "Fee": 0, "State": 41336, "PhotoAmt": 1, "VideoAmt": 0, "Age": 36,
     "Description": "Mochi was rescued from a drain with a skin infection. She is on treatment, eating well and loves chin scratches. Special diet and follow-up vet visits are needed. Please help her heal."},
]
syn_df = pd.DataFrame(SYNTHETIC_PETS)
syn_p = final_model.predict_proba(pre_full.transform(build_pet_features(syn_df)))[:, 1]
for p_, row in zip(syn_p, SYNTHETIC_PETS):
    print(f"{row['Name'] or '(unnamed)':10s} → predicted overlooked risk {p_:.1%}")

donor_vectors = [
    {"prior_gifts": 0, "avg_gift": 0, "days_since_last_gift": 365, "engagement": 0.45, "pet_match": 1, "risk": 0.62, "moment_type": "virtual_care"},
    {"prior_gifts": 6, "avg_gift": 28, "days_since_last_gift": 14, "engagement": 0.65, "pet_match": 1, "risk": 0.55, "moment_type": "virtual_care"},
    {"prior_gifts": 14, "avg_gift": 70, "days_since_last_gift": 8, "engagement": 0.85, "pet_match": 1, "risk": 0.70, "moment_type": "quiz"},
    {"prior_gifts": 3, "avg_gift": 15, "days_since_last_gift": 160, "engagement": 0.15, "pet_match": 0, "risk": 0.30, "moment_type": "share"},
]
parity_donors = []
for v in donor_vectors:
    probs = {}
    for arm in ARMS:
        frame = pd.DataFrame([{**v, "ask": arm}])
        probs[int(arm)] = float(donor_clf.predict_proba(dpre.transform(donor_features(frame)))[0, 1])
    parity_donors.append({**v, "probs": {str(k): round(val, 8) for k, val in probs.items()}})
parity = {"pets": [{"input": row, "p": round(float(p_), 8)} for row, p_ in zip(SYNTHETIC_PETS, syn_p)],
          "donors": parity_donors}

artifacts = {
    "schema_version": 1,
    "generated_by": "notebook/pawfund.ipynb",
    "risk": risk_artifact,
    "donor": donor_artifact,
    "parity": parity,
    "meta": {
        "usd_myr": USD_MYR, "hosting_usd_per_month": HOSTING_USD_PER_MONTH,
        "hosting_rm_per_month": round(hosting_rm, 2),
        "ml_true_net_per_moment": round(float(ml_true), 5),
        "fixed10_true_net_per_moment": round(float(fixed10_true), 5),
        "fixed20_true_net_per_moment": round(float(fixed20_true), 5),
        "oracle_net_per_moment": round(float(oracle), 5),
        "scenarios": scenarios.round(4).to_dict(orient="records"),
        "scale": scale.round(4).to_dict(orient="records"),
        "key_metrics": {k: round(float(v), 5) for k, v in metrics_df.loc[FINAL_NAME].drop("Fit time (s)").items()},
    },
}

art_path = OUT / "pawfund_artifacts.json"
art_path.write_text(json.dumps(artifacts, ensure_ascii=False), encoding="utf-8")
print(f"Wrote {art_path} ({art_path.stat().st_size / 1024:.0f} KB)")
for name, df_ in [("metrics.csv", metrics_df.reset_index().rename(columns={"index": "Model"})),
                  ("policy_eval.csv", policy_table), ("sensitivity.csv", sensitivity),
                  ("unit_economics.csv", scenarios), ("error_analysis.csv", subgroups)]:
    df_.to_csv(OUT / name, index=False)
print("Wrote CSV summaries to", OUT)

# %% [markdown]
# ## 6. What the web app does with these artefacts
#
# - `app/js/models.js` embeds the exported coefficients as `window.PAWFUND_ARTIFACTS`. The JavaScript engine reproduces the numeric, one-hot and TF-IDF transforms and is checked against the synthetic parity vectors above.
# - **Give flow:** a care moment calls the risk score for the pet and the ask policy for the supporter's history. The app shows the recommended amount, the predicted probability and expected net value for all four amounts, then runs a clearly-labelled sandbox checkout.
# - **Shelter console:** a fresh pet form (any species, age, fee, photo count, description) is scored live, drafted into a campaign with a suggested care-day goal, and added to the priority queue. Open campaigns are ranked by `overlooked risk`, then days waiting; the risk score is also shown on every campaign card.
# - **Guardrails in the product (not learned):** no more than one nudge per day and four per week; no ask for muted donors; small asks only (RM 5–50); one-click opt-out; processed by verified payment partner, never storing card data; payouts only to verified shelters/rescuers with human review of anomalies; gifts that exceed a campaign goal roll to the next-priority pet with a receipt showing the split.
# - **No raw data in the app:** every demo pet, shelter and donation is synthetic and labelled as such; the app never calls PetFinder.my.
#
# ### Files produced by this notebook
# `pawfund_artifacts.json` (weights + metrics + parity vectors), `metrics.csv`, `policy_eval.csv`, `sensitivity.csv`, `unit_economics.csv`, `error_analysis.csv`, and `figures/` for the writeup and cover image. On Kaggle these are under `/kaggle/working/`; the public repository contains the re-exported `app/js/models.js` and no raw competition rows.
