# Gemini-Umstellung am 2. Dezember 2026

Google leitet Argon am 15. Dezember 2026 auf Carbon um. Die auswählbare Option in Garten und Rezepte heißt bereits Gemini 4 Carbon. Alte lokale Auswahlen und freigegebene Modellrechte werden übernommen, gesperrte Modelle bleiben gesperrt. Der Server akzeptiert den alten Namen als Alias und prüft weiterhin die gemeinsame Modellfreigabe und Quote.

Carbon verwendet im Garten eine niedrige Denktiefe und höchstens 32.768 Tokens für Denken und Antwort zusammen. Die Anfrage wird nach 120 Sekunden abgebrochen, die Oberfläche wartet bis zu 135 Sekunden. Carbon kann mehr kosten und länger brauchen; Flash eignet sich meist besser für Alltagsfragen. Unvollständige Antworten werden abgewiesen. Es gibt keinen automatischen kostenpflichtigen Wiederholungsversuch.

Andere Modellgrenzen, Anbieterwahl, gemeinsame Anfragequoten, Anmeldung und Rechte bleiben erhalten. Abnehmen und Zuhause enthalten keine Argon-Modellwahl und behalten Flash-Lite. Schlüssel werden weder ausgelesen noch veröffentlicht.

Die Migration unter `supabase/migrations/` aktualisiert ausschließlich die Modellnamen und ihre Kompatibilität in der bestehenden Adminfunktion. Deren Entsperrprüfung, Versionskontrolle und Rechte bleiben erhalten. Alte offene Adminfenster bekommen die bisherige Argon-Kennung zusätzlich als Alias; gespeichert wird nur Carbon. `CREATE OR REPLACE` erhält bestehende Funktionsberechtigungen. Die Rezepte-Funktion liegt im Rezepte-Repository, wird aber im gemeinsamen Gartenprojekt betrieben.

Geprüft mit Funktionstests, nachgebildeten Anbieterantworten und Browserauswahl. Keine kostenpflichtigen Modellaufrufe für die Migration.

Offizielle Quellen: [Abkündigung](https://aistudio.google.com/docs/deprecations#gemini-4-models), [Migration](https://aistudio.google.com/docs/whats-new-gemini-4-carbon#migrate-from-gemini-4-argon), [GenerateContent](https://aistudio.google.com/api-reference/generate-content).
