import type { Quiz } from '../game/types.ts';

export const SAMPLE_QUIZZES: Quiz[] = [
  {
    id: 'sample-general',
    title: 'General Knowledge',
    emoji: '🌍',
    questions: [
      { text: 'What is the capital of Australia?', answers: ['Sydney', 'Canberra', 'Melbourne', 'Perth'], correctIndex: 1, timeLimit: 20 },
      { text: 'Which planet is known as the Red Planet?', answers: ['Venus', 'Jupiter', 'Mars', 'Saturn'], correctIndex: 2, timeLimit: 15 },
      { text: 'How many continents are there on Earth?', answers: ['5', '6', '7', '8'], correctIndex: 2, timeLimit: 15 },
      { text: 'Who painted the Mona Lisa?', answers: ['Vincent van Gogh', 'Pablo Picasso', 'Claude Monet', 'Leonardo da Vinci'], correctIndex: 3, timeLimit: 20 },
      { text: 'What is the largest ocean on Earth?', answers: ['Atlantic', 'Indian', 'Arctic', 'Pacific'], correctIndex: 3, timeLimit: 15 },
      { text: 'In which year did humans first walk on the Moon?', answers: ['1959', '1965', '1969', '1973'], correctIndex: 2, timeLimit: 20 },
    ],
  },
  {
    id: 'sample-science',
    title: 'Science & Nature',
    emoji: '🔬',
    questions: [
      { text: 'What is the chemical symbol for gold?', answers: ['Go', 'Gd', 'Au', 'Ag'], correctIndex: 2, timeLimit: 15 },
      { text: 'How many bones does an adult human body have?', answers: ['186', '206', '226', '246'], correctIndex: 1, timeLimit: 20 },
      { text: 'Which gas do plants absorb from the air?', answers: ['Oxygen', 'Nitrogen', 'Carbon dioxide', 'Hydrogen'], correctIndex: 2, timeLimit: 15 },
      { text: 'What is the fastest land animal?', answers: ['Cheetah', 'Lion', 'Pronghorn', 'Greyhound'], correctIndex: 0, timeLimit: 15 },
      { text: 'What keeps the planets in orbit around the Sun?', answers: ['Magnetism', 'Gravity', 'Friction', 'Inertia'], correctIndex: 1, timeLimit: 15 },
      { text: 'Sound travels fastest through…', answers: ['Air', 'Water', 'Steel', 'A vacuum'], correctIndex: 2, timeLimit: 20 },
    ],
  },
  {
    id: 'sample-norway',
    title: 'Norway Trivia',
    emoji: '🇳🇴',
    questions: [
      { text: 'What is the capital of Norway?', answers: ['Bergen', 'Oslo', 'Trondheim', 'Stavanger'], correctIndex: 1, timeLimit: 10 },
      { text: 'Which phenomenon lights up northern Norway’s winter sky?', answers: ['Aurora borealis', 'Midnight sun', 'Ball lightning', 'Zodiacal light'], correctIndex: 0, timeLimit: 15 },
      { text: 'Norway’s long, narrow sea inlets carved by glaciers are called…', answers: ['Lagoons', 'Fjords', 'Deltas', 'Atolls'], correctIndex: 1, timeLimit: 15 },
      { text: 'Which ocean borders Norway to the north?', answers: ['Atlantic', 'Pacific', 'Arctic', 'Indian'], correctIndex: 2, timeLimit: 15 },
      { text: 'What is “brunost”?', answers: ['A ski wax', 'A brown cheese', 'A fishing boat', 'A folk dance'], correctIndex: 1, timeLimit: 15 },
    ],
  },
  {
    id: 'sample-code',
    title: 'Code & Computers',
    emoji: '⚡',
    questions: [
      { text: 'Which keyword declares a block-scoped constant in JavaScript?', answers: ['var', 'let', 'const', 'static'], correctIndex: 2, timeLimit: 20 },
      { text: 'What does `typeof null` return in JavaScript?', answers: ['"null"', '"object"', '"undefined"', '"number"'], correctIndex: 1, timeLimit: 20 },
      { text: 'What does HTML stand for?', answers: ['HyperText Markup Language', 'High Tech Modern Language', 'Hyperlink Text Mode Logic', 'Home Tool Markup Language'], correctIndex: 0, timeLimit: 15 },
      { text: 'How many bits are in a byte?', answers: ['4', '8', '16', '32'], correctIndex: 1, timeLimit: 10 },
      { text: 'Which data structure works “last in, first out”?', answers: ['Queue', 'Stack', 'Tree', 'Graph'], correctIndex: 1, timeLimit: 15 },
      { text: 'What does JSON stand for?', answers: ['JavaScript Object Notation', 'Java Standard Output Network', 'JavaScript Online Nodes', 'Java Serialized Object Namespace'], correctIndex: 0, timeLimit: 15 },
    ],
  },
];
