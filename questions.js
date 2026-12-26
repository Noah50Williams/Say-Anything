export const QUESTION_BANK = [
  "What's the worst thing to hear from your doctor?",
  "What's something you should NEVER say on a first date?",
  "What's the worst excuse for being late?",
  "What's something you should never Google?",
  "What's the most suspicious thing to say while leaving a bank?",
  "What's the worst thing to find in your refrigerator?",
  "What's a terrible slogan for a dentist's office?",
  "What's the worst thing a wedding DJ could announce?",
  "What's something you don't want your pilot to say?",
  "What's the worst name for a family restaurant?",
  "What's a bad answer to 'What do you bring to this relationship?'",
  "What's the worst thing to yell during a job interview?",
  "What's a terrible thing to put on a motivational poster?",
  "What's the worst possible theme for a children's birthday party?",
  "What's something you should not hear from your mechanic?",
  "What's the worst thing to say when meeting your partner's parents?",
  "What's a terrible name for a new sports team?",
  "What's the most awkward thing to accidentally send in a group chat?",
  "What's the worst thing to discover in your hotel room?",
  "What's a terrible reason to call 911?",
  "What's the worst thing to say during a job performance review?",
  "What's something that would ruin a perfectly good vacation?",
  "What's the worst possible school mascot?",
  "What's a terrible thing to have printed on a T-shirt?",
  "What's the worst thing to say when someone asks, 'Do you remember me?'",
  "What's a suspicious item to bring to a potluck?",
  "What's the worst possible name for a baby?",
  "What's something you never want to hear from a barber?",
  "What's a terrible way to start a wedding toast?",
  "What's the worst thing to say when the power goes out?"
];

export function getThreeQuestions(used = [], bank = QUESTION_BANK) {
  let available = bank.filter(q => !used.includes(q));
  if (available.length < 3) available = [...bank];
  return [...available].sort(() => Math.random() - 0.5).slice(0, 3);
}