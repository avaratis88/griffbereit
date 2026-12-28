# Griffbereit

App zum Nachschlagen eigener Notfall-Zusammenfassungen: Kapitelregister, Themenseiten, Fließschemata (als Linienplan oder Schritt für Schritt), Tabellen, Suche mit Synonymen, Merkliste. Offline nutzbar, installierbar auf dem Homebildschirm.

Das Repo enthält **keine Inhalte**. Sie kommen als `griffbereit-inhalte.txt` über „Inhalte einfügen“ in die App und bleiben im Speicher des Geräts.

## Format der Inhalte

    %% griffbereit 1                          Kopfzeile, Pflicht
    %% stand … / %% hinweis … / %% syn a,b    Stand, Fußzeile, Synonymgruppe
    # 1 Kapitel
    ## 1.1 Thema @8-9 #suchwort,suchwort      @8-9 = Buchseite, @{ERC 2025} = andere Quelle
    >> Fließschema @8 ?Hinweis
    q id Titel // Detail ; Detail             s Start, q Frage, a Aktion, n Notfall, w Warnung, o Ziel
    +a id Titel                               + = gleiche Reihe wie der Knoten davor
    > a-b ja | a-c nein                       Pfeile mit Beschriftung, auch zurück
    === Abschnitt @9
    - Punkt
    ! Warnung
    ? im Buch prüfen
    | Kopf | Kopf                             Tabelle, Leerzeile trennt zwei Tabellen
    %% ende                                   Pflicht

Rechnerdaten stehen als `%%`-Zeilen vor `%% ende`, Felder getrennt durch ` | `:

    %% dosis 6.5, 6.6 | Name | 30–60 mg/kg | max 4500 mg | konz 100 mg/ml; 5 mg/50 ml (Hinweis) | gewicht ideal | info … | quelle …
    %% dosis 6.5 | Name | stufen <60 kg 15 mg; <70 kg 17,5 mg; sonst 20 mg | …     feste Gewichtsstufen, je Stufe auch mg/kg möglich
    %% lauf 4.6 | Name | 0,05–1 µg/kg/min | max 15 IE/h | konz 5 mg/50 ml | info … | quelle …
    %% rechner 7.2 | saeure-basen | gcs       Formelrechner oder Score am Thema, ids in rechnen.js
    %% wert 7.3 | Schematitel | knoten | K: K+ [mmol/l] 1–12 | K<6 -> ziel Hinweis | sonst -> - Text ohne Ziel

`wert`: Felder `X: Name [Einheit] von–bis =Vorgabe` oder `X: Name @score-id`. Die erste zutreffende Regel gilt. Bedingungen kennen `+ - * / ^ < > <= >= &` und Klammern. Fehlerhafte Zeilen überspringt die App, `node tests/rechnen-check.js inhalte.txt` meldet sie.

Formeln und Scores liegen in `rechnen.js`, die Anzeige in `rechner-ui.js` und `rechner.css`. Eingaben zum Patienten werden nie gespeichert.

`S.34` im Text verlinkt das Thema auf Buchseite 34.

## Linienplan

`schema.js` verteilt die Knoten selbst: Reihen (`+`) beeinflussen nur die Reihenfolge. Farbe der Linie: Ziel `n` rot, `w` orange, `o` grün, sonst wie davor. Kurze Enden werden Stichgleise. Schrift: Sofia Sans Semi Condensed (SIL Open Font License).

## App ändern

Bei jeder Änderung in `sw.js` die Versionsnummer in `CACHE` erhöhen und in `index.html` eine neue Version oben in `UPDATES` eintragen. Prüfen: `node tests/format-check.js [inhalte.txt]` und `node tests/rechnen-check.js [inhalte.txt]`.
