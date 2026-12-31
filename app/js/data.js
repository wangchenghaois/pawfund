/* PawFund demo data.
 * IMPORTANT: every shelter, pet, supporter, donation and payout below is SYNTHETIC
 * and created for this hackathon demo. No PetFinder.my listing rows or photos are
 * included. Breed / colour / state category labels are from the PetFinder.my
 * starter label dictionaries (credit: PetFinder.my). */
(function (root) {
  'use strict';

  const breeds = [
    // Dogs
    { id: 307, type: 1, name: 'Mixed Breed' }, { id: 141, type: 1, name: 'Labrador Retriever' },
    { id: 109, type: 1, name: 'Golden Retriever' }, { id: 103, type: 1, name: 'German Shepherd Dog' },
    { id: 206, type: 1, name: 'Siberian Husky' }, { id: 60, type: 1, name: 'Chihuahua' },
    { id: 205, type: 1, name: 'Shih Tzu' }, { id: 178, type: 1, name: 'Pomeranian' },
    { id: 182, type: 1, name: 'Pug' }, { id: 173, type: 1, name: 'Pit Bull Terrier' },
    { id: 75, type: 1, name: 'Dachshund' }, { id: 128, type: 1, name: 'Jack Russell Terrier' },
    { id: 204, type: 1, name: 'Shiba Inu' }, { id: 72, type: 1, name: 'Corgi' },
    { id: 82, type: 1, name: 'English Bulldog' }, { id: 100, type: 1, name: 'French Bulldog' },
    { id: 179, type: 1, name: 'Poodle' }, { id: 195, type: 1, name: 'Schnauzer' },
    { id: 44, type: 1, name: 'Boxer' }, { id: 200, type: 1, name: 'Shar Pei' },
    { id: 147, type: 1, name: 'Maltese' }, { id: 20, type: 1, name: 'Beagle' },
    { id: 39, type: 1, name: 'Border Collie' }, { id: 16, type: 1, name: 'Australian Shepherd' },
    { id: 58, type: 1, name: 'Cavalier King Charles Spaniel' }, { id: 5, type: 1, name: 'Akita' },
    { id: 6, type: 1, name: 'Alaskan Malamute' }, { id: 76, type: 1, name: 'Dalmatian' },
    { id: 189, type: 1, name: 'Rottweiler' }, { id: 240, type: 1, name: 'Yorkshire Terrier Yorkie' },
    // Cats
    { id: 266, type: 2, name: 'Domestic Short Hair' }, { id: 265, type: 2, name: 'Domestic Medium Hair' },
    { id: 264, type: 2, name: 'Domestic Long Hair' }, { id: 299, type: 2, name: 'Tabby' },
    { id: 303, type: 2, name: 'Tortoiseshell' }, { id: 306, type: 2, name: 'Tuxedo' },
    { id: 254, type: 2, name: 'Calico' }, { id: 292, type: 2, name: 'Siamese' },
    { id: 251, type: 2, name: 'British Shorthair' }, { id: 276, type: 2, name: 'Maine Coon' },
    { id: 285, type: 2, name: 'Persian' }, { id: 288, type: 2, name: 'Ragdoll' },
    { id: 289, type: 2, name: 'Russian Blue' }, { id: 290, type: 2, name: 'Scottish Fold' },
    { id: 247, type: 2, name: 'Bengal' }, { id: 243, type: 2, name: 'American Shorthair' },
    { id: 271, type: 2, name: 'Himalayan' }, { id: 278, type: 2, name: 'Munchkin' },
    { id: 298, type: 2, name: 'Sphynx (hairless cat)' }, { id: 297, type: 2, name: 'Somali' },
    { id: 242, type: 2, name: 'American Curl' }, { id: 280, type: 2, name: 'Norwegian Forest Cat' }
  ];

  const states = [
    { id: 41336, name: 'Johor' }, { id: 41325, name: 'Kedah' }, { id: 41367, name: 'Kelantan' },
    { id: 41401, name: 'Kuala Lumpur' }, { id: 41415, name: 'Labuan' }, { id: 41324, name: 'Melaka' },
    { id: 41332, name: 'Negeri Sembilan' }, { id: 41335, name: 'Pahang' }, { id: 41330, name: 'Perak' },
    { id: 41380, name: 'Perlis' }, { id: 41327, name: 'Pulau Pinang' }, { id: 41345, name: 'Sabah' },
    { id: 41342, name: 'Sarawak' }, { id: 41326, name: 'Selangor' }, { id: 41361, name: 'Terengganu' }
  ];

  const colors = [
    { id: 0, name: 'None' }, { id: 1, name: 'Black' }, { id: 2, name: 'Brown' },
    { id: 3, name: 'Golden' }, { id: 4, name: 'Yellow' }, { id: 5, name: 'Cream' },
    { id: 6, name: 'Gray' }, { id: 7, name: 'White' }
  ];

  const opts = {
    gender: [{ id: 1, name: 'Male' }, { id: 2, name: 'Female' }, { id: 3, name: 'Mixed / unknown' }],
    maturity: [{ id: 1, name: 'Small' }, { id: 2, name: 'Medium' }, { id: 3, name: 'Large' }, { id: 4, name: 'Extra large' }],
    fur: [{ id: 1, name: 'Short' }, { id: 2, name: 'Medium' }, { id: 3, name: 'Long' }],
    yesNo: [{ id: 1, name: 'Yes' }, { id: 2, name: 'No' }, { id: 3, name: 'Not sure' }],
    health: [{ id: 1, name: 'Healthy' }, { id: 2, name: 'Minor injury / condition' }, { id: 3, name: 'Serious injury / condition' }]
  };

  const shelters = [
    {
      id: 'sh1', name: 'Rumah Kasih Rescue', short: 'Rumah Kasih', state: 41326, stateName: 'Selangor',
      city: 'Shah Alam', contact: 'Nurul Huda', since: 2019, verified: true,
      blurb: 'Foster-based rescue for cats and dogs in the Klang Valley. Every ringgit pays for food, vet visits and transport.',
      payoutBank: 'Maybank •••• 4821 (sandbox)', seedPayout: 90, seedPayoutDaysAgo: 12
    },
    {
      id: 'sh2', name: 'Meow House Penang', short: 'Meow House', state: 41327, stateName: 'Pulau Pinang',
      city: 'George Town', contact: 'Wei Ling', since: 2021, verified: true,
      blurb: 'A small cat-only shelter in a shophouse, with 26 residents and a waiting list of community cats needing medical care.',
      payoutBank: 'CIMB •••• 7730 (sandbox)', seedPayout: 120, seedPayoutDaysAgo: 9
    },
    {
      id: 'sh3', name: 'Sabah Tails Rescue', short: 'Sabah Tails', state: 41345, stateName: 'Sabah',
      city: 'Kota Kinabalu', contact: 'Joseph Tan', since: 2018, verified: true,
      blurb: 'Coastal rescue team for injured and abandoned dogs. Runs a shelter, a clinic fund and a school outreach programme.',
      payoutBank: 'Public Bank •••• 1196 (sandbox)', seedPayout: 60, seedPayoutDaysAgo: 14
    }
  ];

  // Synthetic pet profiles. Model fields follow the PetFinder.my starter schema.
  const pets = [
    {
      id: 'mochi', shelterId: 'sh2', Name: 'Mochi', Type: 2, Breed1: 266, Breed2: 0, Gender: 2,
      Color1: 1, Color2: 7, Color3: 0, MaturitySize: 2, FurLength: 1, Vaccinated: 1, Dewormed: 1,
      Sterilized: 2, Health: 3, Quantity: 1, Fee: 0, State: 41327, PhotoAmt: 2, VideoAmt: 0, Age: 38,
      Description: 'Mochi was rescued from a drain with a skin infection. She is on treatment, eating well and loves chin scratches. Special diet and follow-up vet visits are needed. Please help her heal.',
      daysWaiting: 92, goal: 225,
      quiz: { q: 'What does Mochi need most while she heals?', options: ['A quiet indoor space, skin care and follow-up vet visits', 'A loud home with lots of other animals', 'Long daily runs on the beach'], answer: 0 }
    },
    {
      id: 'ciku', shelterId: 'sh2', Name: 'Ciku', Type: 2, Breed1: 266, Breed2: 0, Gender: 2,
      Color1: 3, Color2: 7, Color3: 0, MaturitySize: 2, FurLength: 1, Vaccinated: 1, Dewormed: 1,
      Sterilized: 1, Health: 1, Quantity: 1, Fee: 0, State: 41327, PhotoAmt: 10, VideoAmt: 1, Age: 8,
      Description: 'Ciku is healthy, vaccinated and dewormed. She is ready for adoption. Email us today to adopt Ciku!',
      daysWaiting: 41, goal: 150,
      quiz: { q: 'Which home suits Ciku best?', options: ['A family who wants a playful, litter-trained indoor cat', 'A home that keeps her outdoors without shelter', 'An office with no quiet space'], answer: 0 }
    },
    {
      id: 'mimi', shelterId: 'sh2', Name: 'Mimi', Type: 2, Breed1: 285, Breed2: 0, Gender: 2,
      Color1: 5, Color2: 0, Color3: 0, MaturitySize: 1, FurLength: 3, Vaccinated: 2, Dewormed: 2,
      Sterilized: 1, Health: 2, Quantity: 1, Fee: 120, State: 41327, PhotoAmt: 1, VideoAmt: 0, Age: 108,
      Description: 'Mimi was surrendered when her elderly owner passed away. She is shy, needs daily grooming and a quiet indoor home. A special diet is needed for her sensitive stomach. Please help her golden years be comfortable.',
      daysWaiting: 67, goal: 225,
      quiz: { q: 'What should Mimi’s new family prepare for?', options: ['Daily grooming, a quiet room and a gentle diet', 'A busy house with young children and loud music', 'Hours of outdoor roaming every day'], answer: 0 }
    },
    {
      id: 'luna', shelterId: 'sh1', Name: 'Luna', Type: 2, Breed1: 265, Breed2: 0, Gender: 2,
      Color1: 5, Color2: 6, Color3: 0, MaturitySize: 2, FurLength: 2, Vaccinated: 1, Dewormed: 1,
      Sterilized: 1, Health: 3, Quantity: 1, Fee: 80, State: 41326, PhotoAmt: 2, VideoAmt: 0, Age: 96,
      Description: 'Luna is a gentle senior cat who needs daily medication for her kidneys. She is shy at first but loves quiet laps and soft blankets. Urgent medical care is needed while she waits for a calm forever home.',
      daysWaiting: 118, goal: 225,
      quiz: { q: 'What does Luna need every day?', options: ['Kidney medication and a calm, quiet lap', 'A high-energy playmate all day', 'A grooming contest and lots of visitors'], answer: 0 }
    },
    {
      id: 'rocky', shelterId: 'sh1', Name: 'Rocky', Type: 1, Breed1: 307, Breed2: 0, Gender: 1,
      Color1: 2, Color2: 0, Color3: 0, MaturitySize: 3, FurLength: 1, Vaccinated: 3, Dewormed: 3,
      Sterilized: 2, Health: 1, Quantity: 1, Fee: 100, State: 41326, PhotoAmt: 0, VideoAmt: 0, Age: 60,
      Description: 'Rocky was rescued from an industrial area and is still learning to trust people. He needs space, daily walks and patience. No photo yet — a volunteer is working on it.',
      daysWaiting: 54, goal: 150,
      quiz: { q: 'Rocky is still learning to trust people. What helps most?', options: ['Slow introductions, routine and patient daily walks', 'Being picked up by strangers all at once', 'A crowded shelter hall with constant noise'], answer: 0 }
    },
    {
      id: 'biskut', shelterId: 'sh1', Name: 'Biskut', Type: 1, Breed1: 307, Breed2: 0, Gender: 1,
      Color1: 2, Color2: 7, Color3: 0, MaturitySize: 2, FurLength: 1, Vaccinated: 1, Dewormed: 1,
      Sterilized: 1, Health: 2, Quantity: 1, Fee: 50, State: 41326, PhotoAmt: 1, VideoAmt: 0, Age: 48,
      Description: 'Biskut waits by the gate every evening. He is healthy, vaccinated and knows basic commands. Shy with new people but gentle with children. His skin allergy needs simple daily care.',
      daysWaiting: 74, goal: 225,
      quiz: { q: 'What is Biskut’s special care need?', options: ['A simple daily routine for his skin allergy', 'Daily swimming lessons', 'A special diet of chocolate biscuits'], answer: 0 }
    },
    {
      id: 'kopi', shelterId: 'sh3', Name: 'Kopi', Type: 1, Breed1: 307, Breed2: 0, Gender: 1,
      Color1: 2, Color2: 0, Color3: 0, MaturitySize: 2, FurLength: 1, Vaccinated: 1, Dewormed: 1,
      Sterilized: 2, Health: 1, Quantity: 1, Fee: 0, State: 41345, PhotoAmt: 8, VideoAmt: 0, Age: 5,
      Description: 'Kopi is a playful, healthy and vaccinated puppy. He is dewormed and ready for adoption. Email us to adopt Kopi today! Adopt Kopi!',
      daysWaiting: 18, goal: 150,
      quiz: { q: 'Kopi is ready for a loving home. What does a puppy need most?', options: ['Play, patience and a commitment to his whole life', 'A home for a week, then a new family', 'Only a garden and no company'], answer: 0 }
    },
    {
      id: 'taufu', shelterId: 'sh3', Name: 'Tau Fu', Type: 1, Breed1: 307, Breed2: 0, Gender: 1,
      Color1: 7, Color2: 0, Color3: 0, MaturitySize: 2, FurLength: 1, Vaccinated: 1, Dewormed: 1,
      Sterilized: 1, Health: 3, Quantity: 1, Fee: 50, State: 41345, PhotoAmt: 2, VideoAmt: 0, Age: 30,
      Description: 'Tau Fu was hit by a car and lost one front leg. He is healing well, learns fast and loves belly rubs. He needs physiotherapy and a quiet home with daily care. Urgent medical follow-up is needed.',
      daysWaiting: 83, goal: 225,
      quiz: { q: 'What helps Tau Fu thrive now?', options: ['Physiotherapy, a quiet home and daily care', 'Rough play with big dogs', 'Being left alone outdoors for long hours'], answer: 0 }
    }
  ];

  const supporters = [
    {
      id: 'aina', segment: 'new', name: 'Aina', tagline: 'First-time visitor', color: '#EF6C4D',
      prior_gifts: 0, avg_gift: 0, days_since_last_gift: 365, engagement: 0.45,
      pet_pref: 'both', pawpal: null, favorites: [], note: 'No gifts yet. Just exploring and meeting the pets.'
    },
    {
      id: 'daniel', segment: 'casual', name: 'Daniel', tagline: 'Occasional giver', color: '#1F6F5C',
      prior_gifts: 3, avg_gift: 15, days_since_last_gift: 22, engagement: 0.42,
      pet_pref: 'dog', pawpal: null, favorites: [], note: 'Gives now and then, mostly to dogs. Last gift 22 days ago.'
    },
    {
      id: 'sofia', segment: 'pet_parent', name: 'Sofia', tagline: 'Pet parent', color: '#E8AA3A',
      prior_gifts: 7, avg_gift: 32, days_since_last_gift: 12, engagement: 0.70,
      pet_pref: 'cat', pawpal: { active: true, amount: 20, petId: 'ciku', nextInDays: 14 }, favorites: ['mochi'], note: 'Cat lover with a soft spot for seniors. Gives regularly.'
    },
    {
      id: 'maya', segment: 'champion', name: 'Maya', tagline: 'Champion supporter', color: '#17332D',
      prior_gifts: 16, avg_gift: 68, days_since_last_gift: 6, engagement: 0.86,
      pet_pref: 'both', pawpal: { active: true, amount: 50, petId: 'mochi', nextInDays: 9 }, favorites: ['luna'], note: 'A long-time champion who gives every month and shares often.'
    },
    {
      id: 'lim', segment: 'lapsed', name: 'Uncle Lim', tagline: 'Lapsed giver', color: '#8B6F5E',
      prior_gifts: 4, avg_gift: 18, days_since_last_gift: 180, engagement: 0.18,
      pet_pref: 'both', pawpal: null, favorites: [], note: 'Used to give, but it has been six months since the last gift.'
    }
  ];

  // Seed ledger: each entry allocates to one pet. Totals equal the campaign "raised" amounts.
  const seedLedger = [
    { receipt: 'PF-S-1001', donor: 'Mei Ling', petId: 'luna', amount: 50, method: 'fpx', topUp: true, daysAgo: 9 },
    { receipt: 'PF-S-1002', donor: 'Arjun', petId: 'luna', amount: 20, method: 'fpx', topUp: false, daysAgo: 6 },
    { receipt: 'PF-S-1003', donor: 'Anonymous', petId: 'luna', amount: 50, method: 'card', topUp: false, daysAgo: 2 },
    { receipt: 'PF-S-1004', donor: 'Hafiz', petId: 'rocky', amount: 20, method: 'fpx', topUp: false, daysAgo: 5 },
    { receipt: 'PF-S-1005', donor: 'Sarah', petId: 'rocky', amount: 15, method: 'card', topUp: true, daysAgo: 1 },
    { receipt: 'PF-S-1006', donor: 'Farah', petId: 'biskut', amount: 30, method: 'fpx', topUp: true, daysAgo: 8 },
    { receipt: 'PF-S-1007', donor: 'Kumar', petId: 'biskut', amount: 30, method: 'fpx', topUp: false, daysAgo: 3 },
    { receipt: 'PF-S-2001', donor: 'Tan', petId: 'mochi', amount: 50, method: 'fpx', topUp: true, daysAgo: 11 },
    { receipt: 'PF-S-2002', donor: 'Priya', petId: 'mochi', amount: 40, method: 'card', topUp: false, daysAgo: 7 },
    { receipt: 'PF-S-2003', donor: 'Anonymous', petId: 'mochi', amount: 30, method: 'fpx', topUp: false, daysAgo: 4 },
    { receipt: 'PF-S-2004', donor: 'Siew', petId: 'mochi', amount: 50, method: 'fpx', topUp: true, daysAgo: 1, pawpal: true },
    { receipt: 'PF-S-2005', donor: 'Aisyah', petId: 'ciku', amount: 50, method: 'fpx', topUp: true, daysAgo: 10, pawpal: true },
    { receipt: 'PF-S-2006', donor: 'Ben', petId: 'ciku', amount: 40, method: 'fpx', topUp: false, daysAgo: 8 },
    { receipt: 'PF-S-2007', donor: 'Chloe', petId: 'ciku', amount: 30, method: 'card', topUp: true, daysAgo: 5 },
    { receipt: 'PF-S-2008', donor: 'Dev', petId: 'ciku', amount: 20, method: 'fpx', topUp: false, daysAgo: 2 },
    { receipt: 'PF-S-2009', donor: 'Grace', petId: 'mimi', amount: 25, method: 'fpx', topUp: false, daysAgo: 4 },
    { receipt: 'PF-S-3001', donor: 'Amir', petId: 'kopi', amount: 20, method: 'fpx', topUp: false, daysAgo: 6 },
    { receipt: 'PF-S-3002', donor: 'Nur', petId: 'kopi', amount: 25, method: 'card', topUp: true, daysAgo: 2 },
    { receipt: 'PF-S-3003', donor: 'Joseph', petId: 'taufu', amount: 50, method: 'fpx', topUp: true, daysAgo: 9 },
    { receipt: 'PF-S-3004', donor: 'Mary', petId: 'taufu', amount: 30, method: 'fpx', topUp: false, daysAgo: 6 },
    { receipt: 'PF-S-3005', donor: 'Anonymous', petId: 'taufu', amount: 30, method: 'card', topUp: false, daysAgo: 1 }
  ];

  const feeRules = {
    fpxFlat: 1.25, sst: 0.08,
    cardRate: 0.018,
    dailyCareCost: 5
  };

  const quizGeneric = {
    q: 'What helps a new listing get seen by the right family?',
    options: ['Clear photos, an honest description and a share from a friend', 'A very long list of keywords copied from other pets', 'Waiting quietly and hoping for the best'],
    answer: 0
  };

  function suggestGoal(pet) {
    const age = Number(pet.Age) || 0;
    const health = Number(pet.Health) || 1;
    const qty = Math.min(Math.max(Number(pet.Quantity) || 1, 1), 3);
    const days = (age > 84 || health > 1) ? 45 : 30;
    return feeRules.dailyCareCost * days * qty;
  }

  const data = {
    breeds, states, colors, opts, shelters, pets, supporters, seedLedger, feeRules, quizGeneric,
    suggestGoal
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = data;
  root.PawFundData = data;
})(typeof globalThis !== 'undefined' ? globalThis : this);
