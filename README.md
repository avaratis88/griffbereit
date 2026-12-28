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

`S.34` im Text verlinkt das Thema auf Buchseite 34.

## Linienplan

`schema.js` verteilt die Knoten selbst: Reihen (`+`) beeinflussen nur die Reihenfolge. Farbe der Linie: Ziel `n` rot, `w` orange, `o` grün, sonst wie davor. Kurze Enden werden Stichgleise. Schrift: Sofia Sans Semi Condensed (SIL Open Font License).

## App ändern

Bei jeder Änderung in `sw.js` die Versionsnummer in `CACHE` erhöhen und in `index.html` eine neue Version oben in `UPDATES` eintragen. Prüfen: `node tests/format-check.js [inhalte.txt]`.
