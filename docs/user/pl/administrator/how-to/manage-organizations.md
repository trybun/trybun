---
title: Zarządzaj organizacjami
description: Zgrupuj użytkowników końcowych firmy klienta w organizacji, z jej domenami e-mail, projektami, do których ma dostęp, i członkami.
views: ['/admin/organizations', '/admin/organizations/[organizationId]']
---

Organizacja to firma klienta: jej domeny e-mail, projekty, do których ma dostęp, i jej członkowie, czyli użytkownicy końcowi firmy. Organizacje są opcjonalne – Trybun działa bez nich. Zarządza nimi tylko Administrator.

## Utwórz organizację

1. Otwórz **Administrację**, potem **Organizacje**, i wybierz **Nowa organizacja**.
2. Wpisz **Nazwę**. Musi być unikalna wśród wszystkich organizacji, aktywnych i zarchiwizowanych, bez względu na wielkość liter.
3. Opcjonalnie wpisz **Domeny e-mail** firmy, oddzielone przecinkami, np. `firma.pl, firma.com`.
4. Wybierz **Utwórz organizację**. Organizacja się otworzy.

## Domeny e-mail

W sekcji **Domeny e-mail** wpisz domenę i wybierz **Dodaj domenę** albo wybierz **Usuń** obok domeny. Po dodaniu domeny pole czeka na kolejną. Po usunięciu domeny komunikat oferuje **Cofnij**, które dodaje ją z powrotem, dopóki go nie zamkniesz, nie pojawi się kolejny komunikat albo nie wprowadzisz kolejnej zmiany. Organizacja może mieć najwyżej 50 domen.

Domeny wskazują, które adresy e-mail należą do firmy. Domena pasuje dokładnie – `firma.pl` nie obejmuje `oddzial.firma.pl`; subdomenę dodaj jako osobną domenę. Domena należy tylko do jednej organizacji, także gdy ta organizacja jest zarchiwizowana. Nie można dodać publicznych domen poczty, takich jak `gmail.com`, bo ich użytkownicy nie są jedną firmą.

Dodanie ani usunięcie domeny nigdy nie dodaje ani nie usuwa członków.

## Projekty

W sekcji **Projekty** dodaj projekty, do których organizacja ma dostęp, albo wybierz **Usuń**, aby odebrać dostęp; najpierw to potwierdzasz, bo członkowie organizacji tracą dostęp do zgłoszeń projektu. Dodawać i usuwać można tylko aktywne projekty. Ustawienia projektu pokazują organizacje, które mają do niego dostęp – osobno aktywne i zarchiwizowane.

## Członkowie

1. W sekcji **Członkowie** wpisz adres e-mail istniejącego użytkownika końcowego i wybierz **Dodaj członka**.
2. Jeśli osoba należy już do innej organizacji, Trybun najpierw pyta: użytkownik końcowy należy tylko do jednej organizacji, a przeniesienie zmienia, które zgłoszenia widzi. Potwierdź, aby ją przenieść.

Członkowie zespołu nigdy nie należą do organizacji. Aby usunąć członka, wybierz **Usuń** obok niego i potwierdź: traci dostęp do zgłoszeń organizacji i przestaje je obserwować. Możesz dodać go ponownie po adresie e-mail; członka bez adresu e-mail nie da się dodać ponownie. Usunięcie z organizacji zachowuje konto osoby i projekty, do których dodano ją osobiście.

## Zarchiwizuj, przywróć i usuń

Otwórz organizację:

- **Zarchiwizuj organizację** w **Strefie zagrożenia** najpierw pyta o potwierdzenie i sprawia, że jest tylko do odczytu, dopóki jej nie przywrócisz: nie można zmienić jej nazwy, domen, projektów ani członków. Jej domeny pozostają zarezerwowane. Oczekujące zaproszenia do niej zostają odwołane i nie wracają po przywróceniu.
- **Przywróć organizację z archiwum** w banerze zarchiwizowanej organizacji przywraca ją.
- **Usuń organizację** w **Strefie zagrożenia** usuwa ją razem z domenami, dostępem do projektów i członkostwami, gdy wpiszesz jej nazwę, aby potwierdzić; członkowie zachowują konta. Potem otworzy się lista organizacji z komunikatem, że ją usunięto. Tego nie można cofnąć. Organizacji ze zgłoszeniami nie można usunąć – zamiast tego ją zarchiwizuj.
