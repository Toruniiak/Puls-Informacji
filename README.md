# Puls Informacji

Responsywny, polskojęzyczny portal informacyjny z redakcyjnym panelem demonstracyjnym, przykładowymi artykułami i opcjonalnym backendem Node.js.

## Wdrożenie statyczne na GitHub Pages

1. Umieść pliki projektu w repozytorium GitHub i wypchnij zmiany do gałęzi `main`.
2. W repozytorium wybierz **Settings → Pages** i ustaw publikację z gałęzi `main`, katalog `/ (root)`. W polu **Custom domain** wpisz `pulsinfo.pl`, zapisz i włącz HTTPS, gdy certyfikat będzie gotowy.
3. Domena `pulsinfo.pl` jest ustawiona w pliku `CNAME`, adresie kanonicznym, JSON-LD, `robots.txt` i `sitemap.xml`. Skonfiguruj rekordy DNS u rejestratora zgodnie z sekcją niżej.
4. Strona działa bez backendu. Artykuły wczytywane są z `data/articles.json`.
5. `admin.html` działa w trybie demo: zmiany są zachowane tylko w `localStorage` bieżącej przeglądarki. Wybierz „Eksportuj articles.json”, a następnie skopiuj wyeksportowany plik do `data/articles.json` i commituj go do repozytorium, aby opublikować zmiany.

### DNS dla domeny

U rejestratora domeny ustaw dla domeny głównej (`@`) rekordy A na adresy GitHub Pages: `185.199.108.153`, `185.199.109.153`, `185.199.110.153`, `185.199.111.153`. Ustaw rekord AAAA na `2606:50c0:8000::153`, `2606:50c0:8001::153`, `2606:50c0:8002::153` i `2606:50c0:8003::153`, jeśli panel DNS obsługuje IPv6. Dla `www` ustaw CNAME na `Toruniiak.github.io`. Usuń konfliktujące rekordy A/AAAA dla `@` oraz CNAME dla `www`, jeśli wskazują inny hosting. Po propagacji DNS zweryfikuj domenę w **Settings → Pages** i włącz **Enforce HTTPS**.

GitHub Pages jest hostingiem statycznym. Nie uruchamia `server.js`, nie zapewnia trwałego zapisu artykułów na serwerze ani bezpiecznej weryfikacji logowania. Nie używaj panelu demonstracyjnego jako zabezpieczonego panelu produkcyjnego.

## Uruchomienie backendu Node.js

Wymagany jest Node.js 20 lub nowszy.

```sh
npm install
cp .env.example .env
```

Wygeneruj hash bcrypt dla wybranego hasła administratora:

```sh
node -e "require('bcryptjs').hash(process.argv[1], 12).then(console.log)" 'TWOJE_MOCNE_HASLO'
```

Ustaw w lokalnym `.env`:

```dotenv
ADMIN_LOGIN=wybrany_login
ADMIN_PASSWORD_HASH=$2b$12$...
SESSION_SECRET=losowy_sekret_o_dlugości_co_najmniej_32_znakow
PORT=3000
NODE_ENV=development
```

`ADMIN_PASSWORD_HASH` ma zawierać hash, nie hasło. `SESSION_SECRET` wygeneruj jako losową wartość, na przykład `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`. Plik `.env` jest ignorowany przez Git. Nigdy nie umieszczaj haseł, hashy ani sekretu sesji w repozytorium ani w frontendzie.

Uruchom serwer:

```sh
npm start
```

Otwórz `http://localhost:3000`, następnie `http://localhost:3000/login.html`. Backend udostępnia sesję z ciasteczkiem HttpOnly, zabezpieczeniem SameSite, Secure w produkcji, ograniczeniem prób logowania, sprawdzaniem bcrypt, walidacją uploadu obrazów i zapisaniem artykułów w `data/articles.json`.

W produkcji uruchom aplikację za HTTPS i proxy przekazującym poprawnie nagłówki proxy. Zmień `NODE_ENV=production`, ustaw sekrety jako zmienne środowiskowe hostingu i skonfiguruj trwały wolumen dla `data/` oraz `uploads/`. Backend jest pojedynczym, prostym serwerem redakcyjnym; przed wystawieniem publicznie należy dodać kopie zapasowe, kontrolę dostępu do panelu, ochronę CSRF dla wdrożenia z inną polityką pochodzenia i monitoring.

## Zawartość i funkcje

- Strona główna z paskiem alertu, sekcją hero, wyszukiwaniem, najnowszymi artykułami i panelem bocznym.
- Widok artykułu z metadanymi Open Graph, JSON-LD NewsArticle, tagami, udostępnianiem i materiałami powiązanymi.
- Responsywny panel z edycją, usuwaniem, importem/eksportem JSON, szablonami treści, podglądem i lokalnymi podpowiedziami SEO.
- Przykładowy scenariusz alertu jest wyraźnie oznaczony jako demonstracyjny; nie jest potwierdzonym komunikatem RCB.
- `polityka-prywatnosci.html` zawiera informację o trybie demo. Zaktualizuj dane kontaktowe oraz politykę zgodnie z rzeczywistym wdrożeniem.

## Sprawdzenie kodu

```sh
npm run check
```
