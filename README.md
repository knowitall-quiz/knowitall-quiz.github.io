# KNOW IT ALL

Quiz-app met elke dag 50 nieuwe vragen: 25 algemeen en 25 over de laatste drie maanden. Werkt op mobiel en desktop, en na het eerste bezoek ook zonder internet.

## Spelen

- **Dagquiz:** 5 rondes van 10 vragen, elk van makkelijk naar moeilijk. De laatste 7 dagen blijven speelbaar.
- **Met vrienden:** 2 tot 8 spelers op één telefoon, om de beurt, met een ranglijst.
- **Vrij spelen:** kies zelf een onderwerp en het aantal vragen.
- **Nog eens proberen:** vragen die je fout had, kun je opnieuw spelen.
- **Punten:** 10 per goed antwoord, of 5 met een hint of 50/50.

Voortgang en namen blijven op het apparaat zelf.

## Lokaal starten

```bash
python -m http.server 8000
```

Open daarna http://localhost:8000. Op iPhone installeer je de online versie via Safari > Deel > Zet op beginscherm.

## Bestanden

- `dagen/`: de dagpakketten. `dagen/index.json` bepaalt welke dagen er zijn, nieuwste bovenaan. De app laadt de laatste 30.
- `questions.js`: 40 vaste startvragen voor vrij spelen.
- `DAGTAAK.md`: de instructie voor de dagelijkse taak die nieuwe vragen maakt.
- `scripts/validate.mjs`: keurt de vragen op aantal, verdeling, dubbelingen, datums en bronnen. Draai `node scripts/validate.mjs`.

Het script controleert de vorm, niet of een antwoord waar is. Dat moet de dagelijkse taak zelf in de bronnen nakijken.
