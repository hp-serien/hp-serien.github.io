# HP-serien

Följ hur det går för kompisarna på civilingenjör i datateknik vid LiU (start HT 2024): hp, tentaform och lekfulla odds på att bli klar på fem år.

**Sidan:** https://hp-serien.github.io/

## Så funkar det

- **Profiler:** kryssa i hela kurser, eller öppna en kurs och kryssa i enskilda moment som labbar, rapport och tenta. Varje moment ger sina egna hp. Markera också tentatillfällen som skippade, kuggade eller klarade. En klarad tenta kryssar i sitt moment.
- **Skrivskyddad:** besökare kan bara läsa. Öppna https://hp-serien.github.io/#/redigera och klistra in GitHub-nyckeln för att ändra.
- **Inloggningslänk:** i redigeringsläget finns knappen **Inloggningslänk** längst ner. Länken innehåller lösenordet, så dela den bara med gruppen. Byter du lösenord slutar gamla länkar fungera.
- **Form:** de senaste tre skrivna tentorna jämförs med de fem innan. Svåra tentor väger tyngre när man klarar dem och lättare när man kuggar.
- **Odds:** en enkel modell av hur många kurser man hinner klara per termin fram till exjobbet. Ingen riktig prognos.

Profilerna krypteras i webbläsaren (AES-GCM, nyckel via PBKDF2) innan de sparas i `data/profiles.enc.json`. Alla med gruppens lösenord kan läsa dem. Bara den som har en GitHub-nyckel med skrivrätt till repot kan publicera.

## Publicera första gången

1. Skapa en [fine-grained token](https://github.com/settings/personal-access-tokens/new) med **hp-serien** som Resource owner, bara det här repot och **Contents: Read and write**.
2. Öppna https://hp-serien.github.io/#/redigera, klistra in nyckeln, fyll i profilerna och tryck **Publicera**.
3. Välj ett långt lösenord för gruppen.

Den krypterade filen är publik och gamla versioner ligger kvar i historiken. Ett lösenordsbyte skyddar därför bara nya versioner.

## Uppdatera kurser och statistik

```
python scripts/fetch_data.py
```

Kurserna och hp per moment kommer från [LiU Studieinfo](https://studieinfo.liu.se/program/6CDDD/5723) och statistiken från [Y-sektionen](https://ysektionen.se/student/tentastatistik/). Fler utbildningar läggs till i `PROGRAMS` i skriptet.

## Köra lokalt

```
python -m http.server 8123
```
