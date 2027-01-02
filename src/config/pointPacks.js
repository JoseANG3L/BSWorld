// En Sandbox cada peso da 10 puntos. El total ya incluye la bonificación.
function trialPack(pesos, bonusPercent) {
  const basePoints = pesos * 10;
  const bonusPoints = Math.round(basePoints * bonusPercent / 100);
  return { cents: pesos * 100, points: basePoints + bonusPoints, bonusPercent, bonusPoints };
}

export const trialPacks = [
  trialPack(20, 0),
  trialPack(50, 10),
  trialPack(100, 20),
  trialPack(150, 30),
  trialPack(200, 40),
  trialPack(500, 60),
  trialPack(1000, 80),
];
