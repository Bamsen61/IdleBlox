# IdleBlox – prosjektbeskrivelse og driftsgrunnlag

Dokumentversjon: 17

Sist kontrollert mot lokal kode: 2027-01-01

## Instruksjoner Codex ChatGPT skal følge

* Svar på norsk som standard. 
* Hvis noe er uklart og påvirker endringen, spør før endringer gjøres.
* Alle prosjektendringer skal gjøres direkte i filene under `D:\GIT\IdleBlox\`.
* Ikke sync prosjektet mot GitHub. Dette gjør jeg selv i VSCode.
* GitHub adressen er `https://github.com/Bamsen61/IdleBlox`
* Oppgaver og fremtidige planer skal ikke ligge i `IdleBlox Prosjekt.md`. Der skal kun dokumentasjon ligge.
* Oppgaver og fremtidige planer skal sendes til chat.
* Ved hver endringsrunde i prosjektfilen økes dokumentversjonen med 1. Oppdater kontrolldatoen når dokumentet kontrolleres mot koden.
* Ved applikasjonsendringer skal appversjonen økes med 1 og relevante versjonsreferanser i dokumentasjon og tester oppdateres. Appen skal ha et versjonsnummer i koden. Versjonen vises høyrejustert på toppen av forsiden.
* Ikke list lange endringer i chat.
* Når endringer er gjort skal `D:\GIT\IdleBlox\IdleBlox Prosjekt.md` oppdateres så den alltid er konsistent med koden.
* Hvis noe må testes av brukeren, be om kun én test av gangen og vent på svar.
* Når jeg bruker "Du", "Deg" eller lignende, refererer dette til Codex ChatGPT.

## Spillopplevelse

IdleBlox er et avslappende brikkespill for én spiller. Spilleren spiller i eget tempo på et rutenett som starter tomt. Fargerike brikker med tydelig dybde og et oversiktlig brett gir den visuelle retningen. IdleBlox har sitt eget visuelle uttrykk og bruker Block Blast! som visuell sjangerreferanse. [Block Blast! på Google Play](https://play.google.com/store/apps/details?id=com.block.juggle&hl=en)

## Brikker og plassering

- Vanlige brikker består av 1 til 5 like store kvadrater. For brikker med minst to kvadrater skal det finnes en sammenhengende vei mellom alle kvadratene via delte sider. Hjørnekontakt alene forbinder ikke kvadrater. Brikker på fem kvadrater er pentominoer.
- Brikkesettet **Blokker** inneholder to fylte former på 3×3 og 3×2 kvadrater. Begge starter med tre kolonner. Med rotasjon aktivert kan 3×2-blokken roteres til 2×3.
- Spillet genererer tilfeldige brikker med de valgte størrelsene og viser dem i en valgliste under brettet. Alle kvadratene i en brikke har samme farge, valgt blant de tilgjengelige brikkefargene.
- Alle brikkene i valglisten har ulik form, uavhengig av farge. Former som kan bli like ved hjelp av aktivert rotasjon eller speilvending, teller som samme form. Plasser som det ikke finnes flere unike former til, står tomme. Dette gjelder ved spillstart og ved all påfylling.
- Ved hver trekning har alle tilgjengelige unike former som standard lik sannsynlighet, uavhengig av størrelse og antall orienteringer. Hver av de to blokkene teller som én form.
- Med tredobbel vekt aktivert får en form vekt 3 hvis den har minst én gyldig plassering som fullfører en rad eller kolonne. Andre former har vekt 1. Spillet tar hensyn til tillatt rotasjon og speilvending. Flere mulige plasseringer eller linjer gir ingen ekstra vekt. Ved påfylling vurderes brettet etter at fulle linjer er tømt.
- Spilleren plukker opp en brikke fra listen og drar den til brettet. En gyldig plassering krever at alle kvadratene i brikken lander i ledige ruter innenfor brettet. Ved en ugyldig plassering går brikken tilbake til listen. Brettet og poengsummen endres først ved en gyldig plassering.
- Hver brikke har egne hjørneknapper. Øverst til venstre roteres brikken 90 grader med klokken og nederst til høyre mot klokken. Øverst til høyre speilvendes brikken vannrett og nederst til venstre loddrett. Et trykk velger samtidig brikken. Rotasjon og speilvending kan aktiveres uavhengig av hverandre. Bare aktiverte knapper vises.
- En gyldig plassering bruker opp brikken. Ved umiddelbar påfylling erstattes den med én ny tilfeldig brikke. Ved samlet påfylling fylles hele listen først når alle brikkene er brukt.
- Med **Kun brikker som kan plasseres** aktivert må hver brikke ha minst én gyldig plassering med tillatt rotasjon og speilvending. Etter hvert trekk vurderes brettet etter eventuell linjetømming. Brikker som ikke lenger passer, erstattes med en gang, også ved samlet påfylling. Da venter brukte plasser til listen er tom. Hvis det er for få unike former som passer, står resten av plassene tomme.
- **Angre** under valglisten tilbakestiller siste gyldige plassering i en aktiv runde. Brettet, inkludert tømte linjer, poengsummen og hele valglisten gjenopprettes slik de var rett før plasseringen. Spilleren kan angre ett trekk og må plassere en ny brikke før knappen kan brukes igjen.

## Linjer og poeng

- Hver ny rute starter med 1 poeng. Alle gamle ruter som henger sammen med den nye brikken via delte sider i samme farge, får +1 hver. Dette gjelder hele gruppen, også ved flere kontaktpunkter. Hjørnekontakt alene teller ikke.
- Etter denne økningen teller spillet alle fulle rader og kolonner. Først når minst én linje er full, overføres poengene fra hele brettet til totalsummen.
- Ruter med 0 poeng i fulle rader og kolonner settes til 1 før linjepoengene beregnes.
- Ved `n` fulle linjer ganges rutens opparbeidede poeng med `3^n` for hver full linje den inngår i. En gammel rute med 5 poeng gir 15 når én linje fylles. En ny rute i en full linje får i tillegg 1 plasseringspoeng én gang. Den gir 4 ved én linje og 19 i krysset mellom to fulle linjer.
- Alle fulle linjer tømmes samtidig. De øvrige rutene gir sine opparbeidede poeng uten multiplikator og blir stående med 0 poeng. Angre gjenoppretter også poengene i hver rute.

## Seier

Spilleren vinner når brettet blir helt tomt etter en gyldig plassering og tømming av fulle linjer. Runden avsluttes før valglisten fylles på. Endeskjermen viser "Gratulerer!", lokal dato og sluttpoengsum. Sluttpoengsummen registreres i den lokale toppscorelisten. **Spill igjen** starter en runde med samme innstillinger, tomt brett og 0 poeng.

## Når ingen brikker kan plasseres

Etter eventuell påfylling sjekker spillet om noen av brikkene i valglisten har en gyldig plassering i en orientering som de aktive innstillingene tillater. Når ingen passer, vises en dialog med følgende valg.

- **Angre** vises hvis siste plassering kan angres.
- **Nye brikker** erstatter hele valglisten med nye tilfeldige brikker med unike former, opp til valgt antall. Spilleren beholder brettet og poengsummen. Hvis ingen av de nye brikkene passer, vises valget igjen. Valget skjules når **Kun brikker som kan plasseres** er på, siden alle tillatte former da allerede er vurdert.
- **Avslutt** avslutter runden og registrerer sluttpoengsummen i den lokale toppscorelisten.

## Innstillinger

| Innstilling | Valg | Standard |
| --- | --- | --- |
| Brettbredde | 1 til 30 kolonner. | 11 |
| Bretthøyde | 1 til 30 rader. Høyden stilles uavhengig av bredden. | 11 |
| Brikkestørrelser | Velg blant 1, 2, 3, 4 og 5 kvadrater. Minst én størrelse må være valgt hvis Blokker er av. | 2, 3, 4 og 5 |
| Blokker (3×3 og 3×2) | Aktiver begge blokkene alene eller sammen med vanlige brikker. | Av |
| Antall brikkefarger | 1 til 5. | 3 |
| Antall tilgjengelige brikker | 1 til 10 plasser i valglisten. Fra 6 plasser vises listen på to rader. Overflødige plasser står tomme når det finnes færre unike former. | 3 |
| Påfylling | Erstatt hver brikke med én gang, eller fyll hele listen når den er tom. | Erstatt hver brikke med én gang. |
| Rotasjon | Ja eller nei. | Nei |
| Speilvending | Ja eller nei. | Nei |
| Kun brikker som kan plasseres | Tilby bare unike former som passer på brettet. | Av |
| Tredoble sjansen for brikker som kan fylle en rad eller kolonne | Ja eller nei. | Nei |

## Lokal toppscore

Toppscorelisten lagres på hver enhet, beholdes når appen lukkes og oppdateres når en runde avsluttes. Den sorteres med høyeste poengsum først og holdes lokal uten synkronisering mellom enheter.

Toppscorelisten inneholder de 10 høyeste scorene

Hver oppføring vises som `Dato: Poengsum`. Datoen er avslutningsdatoen i enhetens lokale tid, på formatet `yyyy-mm-dd`. Poengsummen vises som et heltall med punktum som tusenskilletegn. Eksempel på en oppføring er `2026-11-26: 12.345`.

## Visuell utforming og tilbakemelding

- Brett og brikker skal fungere i stående og liggende visning på Android-telefoner og -nettbrett. Brettets rader og kolonner er innstillinger, mens layouten tilpasses skjermen.
- Hvert kvadrat i brikken har en tydelig 3D-effekt med lys, skygge og synlige kanter. Tomme ruter, plasserte kvadrater og brikken som holdes, skal være lette å skille fra hverandre.
- Ved touch-drag er fingeren plassert 22 CSS-piksler under brikken. Plasseringsforhåndsvisningen følger den forskjøvne brikken.
- Spilleren får en kort vibrasjon når en brikke plukkes opp og når den slippes. Når en rad eller kolonne tømmes, etterfølges slippulsen av to lengre pulser. Nettleseren må støtte vibrasjon og ha registrert brukerinteraksjon. [Vibration API-spesifikasjonen](https://www.w3.org/TR/vibration/)
- Når linjer tømmes, vises en kort fyrverkerieffekt ved rutene som ble tømt. Poengsummen og brettet skal være lette å lese når effekten er ferdig.
- Opparbeidede poeng vises midt i hver rute. Null vises ikke. Ved utbetaling står beløpet fra hver rute stille i ca. 0,5 sekunder og flyter deretter opp til totalen på ca. 0,75 sekunder. Spilleren kan dra og plassere neste brikke både under animasjonen og mens totalen teller opp. Med redusert bevegelse aktivert vises ny totalsum med én gang.

## PWA og appikon

IdleBlox er en Progressive Web App som kan installeres fra en støttet nettleser på Android-telefoner og -nettbrett og startes fra appikonet. PWA-en leveres over HTTPS med et web app manifest som angir navn, startadresse, `standalone` som visningsmodus og appikoner på 192 × 192 og 512 × 512 piksler. [Installasjonskriterier for Chrome](https://web.dev/articles/install-criteria)

Appikonet viser et fylt rutenett på 5 × 5. Alle 25 rutene er fargelagt, og rutenettet bruker flere tydelig forskjellige farger. Rutene har en enkel 3D-effekt med lys og skygge som er synlig også i liten størrelse. Appikonets rutenett er uavhengig av brettstørrelsen i spillet.

## Implementert løsning

IdleBlox v17 er en statisk PWA i `site/`, uten byggetrinn eller eksterne biblioteker. Spillreglene og appversjonen ligger i `site/game.js`. Grensesnittet støtter dra og slipp med mus og touch, valg med trykk og plassering med piltaster og Enter.

Innstillingene og toppscorelisten lagres i `localStorage` i nettleseren. Endring av innstillingene starter en ny runde. En aktiv runde ligger i minnet. Service workeren mellomlagrer appfilene for frakoblet bruk etter første vellykkede innlasting.

## Publisering

IdleBlox publiseres som en statisk PWA fra GitHub-repositoryet `Bamsen61/IdleBlox` via GitHub Pages. Forventet adresse er `https://bamsen61.github.io/IdleBlox/`. Appens startadresse, ikoner og øvrige ressurser skal fungere under `/IdleBlox/`. [IdleBlox på GitHub](https://github.com/Bamsen61/IdleBlox)

Publiseringskilden i GitHub Pages er satt til "GitHub Actions". Publiseringsworkflowen i `.github/workflows/pages.yml` starter ved push til `main` med endringer i `site/` eller workflowfilen, og kan startes manuelt med `workflow_dispatch`. Publiseringsartefaktet består kun av `site/`. Workflowen bruker GitHubs innebygde token, Pages-rettigheter og environment `github-pages`.
