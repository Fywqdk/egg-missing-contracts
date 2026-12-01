# Manglende kontrakter (Egg, Inc.)

Viser hvilke Egg, Inc.-kontrakter en spiller mangler, hvilke rewards der mangler,
og hvornår kontrakterne forventes at komme igen. Igangværende co-ops vises øverst
med link til coop trackeren og forventet færdigtid.

## Kør lokalt

```bash
python3 server.py        # åbn http://localhost:8000
```

Kun Python-standardbiblioteket bruges. Serveren serverer de statiske filer,
videresender tre Egg, Inc.-API-kald (`/ei/bot_first_contact`,
`/ei_ctx/get_contracts_archive`, `/ei/coop_status`) og cacher kontraktlisten og
Magma-arket i 15 minutter.

## Tak til

Denne app står på skuldrene af andres arbejde:

- **[Magma & Sudomeapizza's contract predictor](https://docs.google.com/spreadsheets/d/12S27vKAJW4P1odWh0CtfEZftv5rI9m2VG6A4122qkrA/htmlview)**
  – alle forventede genudgivelsesdatoer og Ultra-forudsigelser kommer direkte fra
  fanen "Contracts List" i deres ark. Appen henter arket live og laver kun sit eget
  gæt (ud fra tidligere udgivelser) for kontrakter, der ikke står i arket.
- **[Wasmegg-Carpet](https://wasmegg-carpet.netlify.app/)** af
  [CarpetSage](https://github.com/carpetsage) ([wasmegg-carpet/egg](https://github.com/wasmegg-carpet/egg)),
  der bygger videre på [wasmegg](https://github.com/fanaticscripter/egg) af
  [@mk2 (fanaticscripter)](https://github.com/fanaticscripter):
  - `ei.proto` er kopieret derfra.
  - Kontraktkataloget (`periodicals/data/contracts.json`) hentes derfra.
  - API-kaldene, logikken for spillede/manglende kontrakter (*past-contracts*) og
    beregningen af forventet færdigtid (*eicoop* / coop trackeren) er porteret derfra.
  - Igangværende co-ops linker til [coop trackeren](https://eicoop-carpet.netlify.app/).

  Wasmegg-Carpet er udgivet under MIT-licensen; den originale licenstekst ligger i
  [`LICENSE-wasmegg`](LICENSE-wasmegg).

Ikke tilknyttet Auxbrain. Egg, Inc. er et varemærke tilhørende Auxbrain Inc.
