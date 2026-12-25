"use strict";

/* =========================================================
   Gov Prep Hub — questions.js
   Contains exam-wise and subject-wise quiz questions
   ========================================================= */

const questions = [

  /* ---------- 1. GENERAL INTELLIGENCE & REASONING ---------- */

  {
    id: 1,
    exam: "SSC CHSL",
    subject: "Reasoning",
    topic: "Analogy",
    question: "Book is to Reading as Food is to?",
    options: [
      "Cooking",
      "Eating",
      "Buying",
      "Selling"
    ],
    answer: 1,
    explanation: "A book is read, and food is eaten."
  },

  {
    id: 2,
    exam: "SSC CHSL",
    subject: "Reasoning",
    topic: "Number Series",
    question: "Find the next number: 2, 4, 8, 16, ?",
    options: ["20", "24", "32", "36"],
    answer: 2,
    explanation: "Each number is multiplied by 2."
  },

  {
    id: 3,
    exam: "SSC CHSL",
    subject: "Reasoning",
    topic: "Coding-Decoding",
    question: "If CAT is coded as DBU, how is DOG coded?",
    options: ["EPH", "FQI", "DNG", "EOG"],
    answer: 0,
    explanation: "Each letter is shifted one position forward."
  },

  /* ---------- 2. QUANTITATIVE APTITUDE ---------- */

  {
    id: 4,
    exam: "SSC CHSL",
    subject: "Quantitative Aptitude",
    topic: "Percentage",
    question: "What is 25% of 200?",
    options: ["25", "40", "50", "75"],
    answer: 2,
    explanation: "25/100 × 200 = 50."
  },

  {
    id: 5,
    exam: "SSC CHSL",
    subject: "Quantitative Aptitude",
    topic: "Average",
    question: "What is the average of 10, 20 and 30?",
    options: ["15", "20", "25", "30"],
    answer: 1,
    explanation: "(10 + 20 + 30) / 3 = 20."
  },

  {
    id: 6,
    exam: "SSC CHSL",
    subject: "Quantitative Aptitude",
    topic: "Simple Interest",
    question: "Find the simple interest on ₹1000 at 10% per annum for 2 years.",
    options: ["100", "150", "200", "250"],
    answer: 2,
    explanation: "SI = (1000 × 10 × 2) / 100 = 200."
  },

  /* ---------- 3. ENGLISH LANGUAGE ---------- */

  {
    id: 7,
    exam: "SSC CHSL",
    subject: "English",
    topic: "Synonyms",
    question: "Choose the synonym of 'Rapid'.",
    options: ["Slow", "Fast", "Weak", "Quiet"],
    answer: 1,
    explanation: "Rapid means fast or quick."
  },

  {
    id: 8,
    exam: "SSC CHSL",
    subject: "English",
    topic: "Antonyms",
    question: "Choose the antonym of 'Ancient'.",
    options: ["Old", "Historic", "Modern", "Traditional"],
    answer: 2,
    explanation: "The opposite of ancient is modern."
  },

  {
    id: 9,
    exam: "SSC CHSL",
    subject: "English",
    topic: "Fill in the Blanks",
    question: "She ___ to college every day.",
    options: ["Go", "Going", "Goes", "Gone"],
    answer: 2,
    explanation: "With 'she' in the simple present, we use 'goes'."
  },

  /* ---------- 4. GENERAL AWARENESS ---------- */

  {
    id: 10,
    exam: "SSC CHSL",
    subject: "General Awareness",
    topic: "Polity",
    question: "When did the Constitution of India come into effect?",
    options: [
      "15 August 1947",
      "26 January 1950",
      "26 November 1949",
      "2 October 1950"
    ],
    answer: 1,
    explanation: "The Constitution came into effect on 26 January 1950."
  },

  {
    id: 11,
    exam: "SSC CHSL",
    subject: "General Awareness",
    topic: "Science",
    question: "Which planet is known as the Red Planet?",
    options: ["Venus", "Jupiter", "Mars", "Saturn"],
    answer: 2,
    explanation: "Mars is known as the Red Planet."
  },

  {
    id: 12,
    exam: "SSC CHSL",
    subject: "General Awareness",
    topic: "Geography",
    question: "Which is the largest ocean on Earth?",
    options: [
      "Indian Ocean",
      "Atlantic Ocean",
      "Arctic Ocean",
      "Pacific Ocean"
    ],
    answer: 3,
    explanation: "The Pacific Ocean is the largest ocean."
  },


  /* ---------- ADDITIONAL REASONING QUESTIONS ---------- */

  {
    id: 13,
    exam: "SSC CHSL",
    subject: "Reasoning",
    topic: "Analogy",
    question: "Doctor is to Hospital as Teacher is to?",
    options: ["Market", "School", "Bank", "Court"],
    answer: 1,
    explanation: "A doctor works in a hospital; a teacher works in a school."
  },
  {
    id: 14,
    exam: "SSC CHSL",
    subject: "Reasoning",
    topic: "Number Series",
    question: "Find the next number: 3, 6, 12, 24, ?",
    options: ["36", "42", "48", "54"],
    answer: 2,
    explanation: "Each number is multiplied by 2."
  },
  {
    id: 15,
    exam: "SSC CHSL",
    subject: "Reasoning",
    topic: "Alphabet Series",
    question: "Find the next letter: A, C, E, G, ?",
    options: ["H", "I", "J", "K"],
    answer: 1,
    explanation: "Every second letter of the alphabet is selected."
  },
  {
    id: 16,
    exam: "SSC CHSL",
    subject: "Reasoning",
    topic: "Coding-Decoding",
    question: "If BAT is coded as CBU, how is CAT coded?",
    options: ["DBU", "DCU", "EBU", "CBU"],
    answer: 0,
    explanation: "Each letter is shifted one position forward."
  },
  {
    id: 17,
    exam: "SSC CHSL",
    subject: "Reasoning",
    topic: "Odd One Out",
    question: "Choose the odd one out.",
    options: ["Apple", "Mango", "Carrot", "Banana"],
    answer: 2,
    explanation: "Carrot is a vegetable; the others are fruits."
  },
  {
    id: 18,
    exam: "SSC CHSL",
    subject: "Reasoning",
    topic: "Direction Sense",
    question: "A person faces North and turns right. Which direction is the person facing?",
    options: ["West", "South", "East", "North"],
    answer: 2,
    explanation: "A right turn from North leads to East."
  },
  {
    id: 19,
    exam: "SSC CHSL",
    subject: "Reasoning",
    topic: "Blood Relations",
    question: "Your mother's brother is your?",
    options: ["Paternal uncle", "Maternal uncle", "Cousin", "Nephew"],
    answer: 1,
    explanation: "Your mother's brother is your maternal uncle."
  },

  /* ---------- ADDITIONAL QUANTITATIVE APTITUDE QUESTIONS ---------- */

  {
    id: 20,
    exam: "SSC CHSL",
    subject: "Quantitative Aptitude",
    topic: "Percentage",
    question: "What is 15% of 400?",
    options: ["40", "50", "60", "80"],
    answer: 2,
    explanation: "15/100 × 400 = 60."
  },
  {
    id: 21,
    exam: "SSC CHSL",
    subject: "Quantitative Aptitude",
    topic: "Profit and Loss",
    question: "An item is bought for ₹500 and sold for ₹600. Find the profit.",
    options: ["₹50", "₹100", "₹150", "₹200"],
    answer: 1,
    explanation: "Profit = Selling Price − Cost Price = ₹100."
  },
  {
    id: 22,
    exam: "SSC CHSL",
    subject: "Quantitative Aptitude",
    topic: "Average",
    question: "Find the average of 5, 10, 15, 20 and 25.",
    options: ["10", "12", "15", "20"],
    answer: 2,
    explanation: "Average = 75 / 5 = 15."
  },
  {
    id: 23,
    exam: "SSC CHSL",
    subject: "Quantitative Aptitude",
    topic: "Ratio",
    question: "Simplify the ratio 20:30.",
    options: ["2:3", "3:2", "4:5", "5:6"],
    answer: 0,
    explanation: "Divide both terms by 10 to get 2:3."
  },
  {
    id: 24,
    exam: "SSC CHSL",
    subject: "Quantitative Aptitude",
    topic: "Simple Interest",
    question: "Find the simple interest on ₹2000 at 5% per annum for 3 years.",
    options: ["₹200", "₹250", "₹300", "₹350"],
    answer: 2,
    explanation: "SI = (2000 × 5 × 3) / 100 = ₹300."
  },
  {
    id: 25,
    exam: "SSC CHSL",
    subject: "Quantitative Aptitude",
    topic: "Time and Work",
    question: "A person completes a job in 10 days. What fraction of the job is completed in one day?",
    options: ["1/5", "1/10", "1/15", "1/20"],
    answer: 1,
    explanation: "One day's work = 1/10 of the total work."
  },
  {
    id: 26,
    exam: "SSC CHSL",
    subject: "Quantitative Aptitude",
    topic: "Number System",
    question: "What is the smallest prime number?",
    options: ["0", "1", "2", "3"],
    answer: 2,
    explanation: "2 is the smallest prime number."
  },

  /* ---------- ADDITIONAL ENGLISH QUESTIONS ---------- */

  {
    id: 27,
    exam: "SSC CHSL",
    subject: "English",
    topic: "Synonyms",
    question: "Choose the synonym of 'Abundant'.",
    options: ["Scarce", "Plentiful", "Empty", "Little"],
    answer: 1,
    explanation: "Abundant means plentiful or available in large quantities."
  },
  {
    id: 28,
    exam: "SSC CHSL",
    subject: "English",
    topic: "Antonyms",
    question: "Choose the antonym of 'Expand'.",
    options: ["Increase", "Extend", "Contract", "Enlarge"],
    answer: 2,
    explanation: "Contract means to become smaller."
  },
  {
    id: 29,
    exam: "SSC CHSL",
    subject: "English",
    topic: "Grammar",
    question: "Choose the grammatically correct sentence.",
    options: [
      "She go to school.",
      "She going to school.",
      "She goes to school.",
      "She gone to school."
    ],
    answer: 2,
    explanation: "She goes is the correct simple present form."
  },
  {
    id: 30,
    exam: "SSC CHSL",
    subject: "English",
    topic: "Fill in the Blanks",
    question: "He is good ___ Mathematics.",
    options: ["in", "at", "on", "by"],
    answer: 1,
    explanation: "The correct expression is good at."
  },
  {
    id: 31,
    exam: "SSC CHSL",
    subject: "English",
    topic: "One Word Substitution",
    question: "A person who writes poems is called a?",
    options: ["Novelist", "Poet", "Editor", "Actor"],
    answer: 1,
    explanation: "A poet writes poems."
  },
  {
    id: 32,
    exam: "SSC CHSL",
    subject: "English",
    topic: "Idioms",
    question: "What does 'Once in a blue moon' mean?",
    options: [
      "Very frequently",
      "Very rarely",
      "Every day",
      "Immediately"
    ],
    answer: 1,
    explanation: "The idiom means something that happens very rarely."
  },
  {
    id: 33,
    exam: "SSC CHSL",
    subject: "English",
    topic: "Articles",
    question: "Choose the correct article: He is ___ honest man.",
    options: ["A", "An", "The", "No article"],
    answer: 1,
    explanation: "Honest begins with a vowel sound, so 'an' is correct."
  },

  /* ---------- ADDITIONAL GENERAL AWARENESS QUESTIONS ---------- */

  {
    id: 34,
    exam: "SSC CHSL",
    subject: "General Awareness",
    topic: "Polity",
    question: "Who is known as the chief architect of the Indian Constitution?",
    options: [
      "Mahatma Gandhi",
      "Dr. B. R. Ambedkar",
      "Jawaharlal Nehru",
      "Sardar Patel"
    ],
    answer: 1,
    explanation: "Dr. B. R. Ambedkar chaired the Drafting Committee."
  },
  {
    id: 35,
    exam: "SSC CHSL",
    subject: "General Awareness",
    topic: "Science",
    question: "What is the chemical symbol for water?",
    options: ["CO2", "O2", "H2O", "NaCl"],
    answer: 2,
    explanation: "Water has the chemical formula H2O."
  },
  {
    id: 36,
    exam: "SSC CHSL",
    subject: "General Awareness",
    topic: "Geography",
    question: "Which is the largest continent?",
    options: ["Africa", "Europe", "Asia", "Australia"],
    answer: 2,
    explanation: "Asia is the largest continent by area."
  },
  {
    id: 37,
    exam: "SSC CHSL",
    subject: "General Awareness",
    topic: "History",
    question: "Who was the first Prime Minister of independent India?",
    options: [
      "Mahatma Gandhi",
      "Jawaharlal Nehru",
      "Sardar Patel",
      "Rajendra Prasad"
    ],
    answer: 1,
    explanation: "Jawaharlal Nehru became India's first Prime Minister."
  },
  {
    id: 38,
    exam: "SSC CHSL",
    subject: "General Awareness",
    topic: "Science",
    question: "Which gas do plants absorb during photosynthesis?",
    options: ["Oxygen", "Nitrogen", "Carbon dioxide", "Hydrogen"],
    answer: 2,
    explanation: "Plants absorb carbon dioxide during photosynthesis."
  },
  {
    id: 39,
    exam: "SSC CHSL",
    subject: "General Awareness",
    topic: "Geography",
    question: "Which imaginary line divides Earth into Northern and Southern Hemispheres?",
    options: ["Tropic of Cancer", "Equator", "Prime Meridian", "Arctic Circle"],
    answer: 1,
    explanation: "The Equator divides Earth into Northern and Southern Hemispheres."
  },
  {
    id: 40,
    exam: "SSC CHSL",
    subject: "General Awareness",
    topic: "Economics",
    question: "Which institution issues currency notes in India, except the one-rupee note?",
    options: [
      "State Bank of India",
      "Reserve Bank of India",
      "Ministry of Finance",
      "NITI Aayog"
    ],
    answer: 1,
    explanation: "The Reserve Bank of India issues most Indian currency notes."
  }


];
if (typeof module !== "undefined" && module.exports) {
    module.exports = questions;
}