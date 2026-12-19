# KNOW IT ALL

Quiz-app met elke week 100 nieuwe vragen: 50 algemeen en 50 over de laatste drie maanden. Werkt op mobiel en desktop, en na het eerste bezoek ook zonder internet.

## Spelen

- **Weekquiz:** 10 rondes van 10 vragen, elk van makkelijk naar moeilijk. Eerdere weken blijven speelbaar.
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

- `weeks/`: de weekpakketten. `weeks/index.json` bepaalt welke weken er zijn, nieuwste bovenaan. De app laadt de laatste 12.
- `questions.js`: 40 vaste startvragen voor vrij spelen.
- `WEEKTAAK.md`: de instructie voor de wekelijkse taak die nieuwe vragen maakt.
- `scripts/validate.mjs`: keurt de vragen op aantal, verdeling, dubbelingen, datums en bronnen. Draai `node scripts/validate.mjs`.

Het script controleert de vorm, niet of een antwoord waar is. Dat moet de wekelijkse taak zelf in de bronnen nakijken.
