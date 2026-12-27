# HP-serien

Följ hur det går för kompisarna på civilingenjör i datateknik vid LiU (start HT 2024): hp, tentaform och lekfulla odds på att bli klar på fem år.

**Sidan:** https://hp-serien.github.io/

## Så funkar det

- **Profiler:** kryssa i hela kurser, eller öppna en kurs och kryssa i enskilda moment som labbar, rapport och tenta. Varje moment ger sina egna hp. Markera också tentatillfällen som skippade, kuggade eller klarade. En klarad tenta kryssar i sitt moment.
- **Ladok-intyg:** i redigeringsläget finns **Import certificate** på startsidan och på varje profil. Öppna resultatintyget (PDF) från Ladok, markera all text med Ctrl+A, kopiera och klistra in. Kurser, moment och klarade tentor med betyg fylls i. Intyget visar bara godkända resultat, så inläsningen lägger bara till. Kuggade och skippade tentor fyller man i själv. Personnummer sparas inte. Tolkningen finns i `js/ladok.js`.
- **Kuggade tentor:** i redigeringsläget markerar **Fill in failed exams** på startsidan alla tillfällen utan resultat som kuggade, från ordinarie tenta tills den klarades eller till i dag, för alla på en gång. Listan visas innan något ändras. Skippade tentor ändrar man sedan på varje profil.
- **Flikar:** Ranking är topplistan. Predictions visar var alla hamnar när terminen är slut och när de tar examen. Fun facts räknar fram roliga fakta ur gruppens tentor.
- **Skrivskyddad:** besökare kan bara läsa. Öppna https://hp-serien.github.io/#/redigera och klistra in GitHub-nyckeln för att ändra.
- **Inloggningslänk:** i redigeringsläget finns knappen **Sign-in link** längst ner. Länken innehåller lösenordet, så dela den bara med gruppen. Byter du lösenord slutar gamla länkar fungera.
- **Form:** de senaste tre skrivna tentorna jämförs med de fem innan. Svåra tentor väger tyngre när man klarar dem och lättare när man kuggar.
- **Språk:** gränssnittet är på engelska. Kurs- och programnamnen kommer från LiU och står på svenska, och Ladok-tolkningen läser det svenska intyget.
- **Odds:** en enkel modell av hur många kurser man hinner klara per termin fram till exjobbet. Ingen riktig prognos.

Profilerna krypteras i webbläsaren (AES-GCM, nyckel via PBKDF2) innan de sparas i `data/profiles.enc.json`. Alla med gruppens lösenord kan läsa dem. Bara den som har en GitHub-nyckel med skrivrätt till repot kan publicera.

## Publicera första gången

1. Skapa en [fine-grained token](https://github.com/settings/personal-access-tokens/new) med **hp-serien** som Resource owner, bara det här repot och **Contents: Read and write**.
2. Öppna https://hp-serien.github.io/#/redigera, klistra in nyckeln, fyll i profilerna och tryck **Publish**.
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
