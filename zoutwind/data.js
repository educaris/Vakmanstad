/*
Zoutwind, personagemaker voor 2d20-rollenspel
Copyright (C) 2026 sleepruim
SPDX-License-Identifier: GPL-3.0-or-later

This program is free software: you can redistribute it and/or modify
it under the terms of the GNU General Public License as published by
the Free Software Foundation, either version 3 of the License, or
(at your option) any later version.

This program is distributed in the hope that it will be useful,
but WITHOUT ANY WARRANTY; without even the implied warranty of
MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
GNU General Public License for more details.

You should have received a copy of the GNU General Public License
along with this program.  If not, see <https://www.gnu.org/licenses/>.
*/
"use strict";
// Wereldgegevens van Veshkar. Voeg gerust items toe; geef elk nieuw item een uniek id.
// Spelregels voor 2d20: vijf vaardigheden, vijf drijfveren.
const SKILLS = [
  ["battle", "Vechten", "Battle"], ["communicate", "Communiceren", "Communicate"], ["discipline", "Discipline", "Discipline"],
  ["move", "Bewegen", "Move"], ["understand", "Begrijpen", "Understand"],
];
const DRIVES5 = [["duty", "Plicht", "Duty"], ["faith", "Geloof", "Faith"], ["justice", "Rechtvaardigheid", "Justice"], ["power", "Macht", "Power"], ["truth", "Waarheid", "Truth"]];
const DRIVE_VALUES = [8, 7, 6, 5, 4];
const STATEMENT_MIN = 6;   // drijfveren vanaf deze waarde krijgen een stelling
const BASE = { pri: 6, sec: 5, other: 4 };
const POINTS = 5, MAX_SKILL = 8, FOCUSES = 4, TALENT_COUNT = 3, ASSETS = 3;
// Eigen suggesties; vervang ze in de app door wat in je regelboek staat.
const FOCUS_IDEAS = {
  battle: ["Korte klingen", "Tactiek", "Hinderlagen", "Schermen"],
  communicate: ["Onderhandelen", "Misleiden", "Etiquette", "Toespraken"],
  discipline: ["Kalm blijven", "Verhoor weerstaan", "Concentratie", "Uithouding"],
  move: ["Sluipen", "Klimmen", "Voertuigen besturen", "Woestijnreizen"],
  understand: ["Geneeskunde", "Techniek", "Geschiedenis", "Mensen doorzien"],
};
const STATEMENTS = {
  duty: ["Mijn mensen gaan voor mijn eigen veiligheid", "Een gegeven woord is een schuld", "Ik volg bevelen, zolang iemand ze durft te geven"],
  faith: ["Niets in de storm gebeurt zonder reden", "Ik vertrouw op wie ik zelf heb opgeleid", "Het zout neemt en het zout geeft"],
  justice: ["Niemand staat boven de gevolgen van zijn daden", "Wie zwijgt over onrecht, helpt mee", "Elke schuld wordt betaald"],
  power: ["Wie het water beheert, beheert het gesprek", "Zwakte is een keuze", "Invloed is veiliger dan een leger"],
  truth: ["Een pijnlijk feit is beter dan een warme leugen", "Alles laat een spoor na", "Kennis hoort niemand toe"],
};
const REPUTATIONS = ["Onomkoopbaar", "Gevaarlijk beleefd", "Altijd op tijd", "Roekeloos", "Discreet", "Geliefd bij het volk", "Koelbloedig", "Onvoorspelbaar"];

const ORIGINS = [
  { id: "morvane", name: "Huis Morvane", text: "Oude adel in torens van roze steen", cloth: "#9c2f4e", trim: "#f3c6a5", past: "groeide op in de roze torens van Huis Morvane, waar elk diner een onderhandeling is" },
  { id: "talisk", name: "Huis Talisk", text: "Krijgsheren van de noordelijke passen", cloth: "#34406b", trim: "#c9d3e6", past: "werd gehard in de noordelijke passen, onder de vaandels van Huis Talisk" },
  { id: "karavaan", name: "Karavaanvolk", text: "Trekkers die nooit twee keer hetzelfde kamp opslaan", cloth: "#b5652f", trim: "#f6dfae", past: "werd geboren tussen twee kampen en kent geen andere thuisbasis dan de karavaan" },
  { id: "glas", name: "Glasblazersgilde", text: "Makers van lenzen, koepels en scherpe afspraken", cloth: "#0f6f73", trim: "#b8ece2", past: "leerde bij de ovens van het Glasblazersgilde dat geduld en vuur alles vormen" },
  { id: "koor", name: "Het Windkoor", text: "Zangers die stormen lezen en voorspellen", cloth: "#6a4a8c", trim: "#e2cff2", past: "leerde bij het Windkoor een storm te horen lang voordat iemand hem ziet" },
  { id: "diep", name: "Dieptegravers", text: "Putbouwers uit de steden onder de zoutkorst", cloth: "#4f5a4a", trim: "#d9d3b0", past: "zag pas op latere leeftijd de zon, na een jeugd in de steden onder het zout" },
];
const ROLES = [
  { id: "gids", pri: "move", sec: "understand", name: "Zoutgids", text: "Vindt paden waar kaarten ophouden", gear: "peilstok, zonnebril van gerookt glas, kaart vol doorhalingen", now: "leidt reizigers over de vlakte" },
  { id: "gezant", pri: "communicate", sec: "discipline", name: "Gezant", text: "Sluit vrede, of stelt oorlog uit", gear: "zegelring, reisschrijfset, twee tegenstrijdige volmachten", now: "onderhandelt namens wie het meest te verliezen heeft" },
  { id: "duellist", pri: "battle", sec: "discipline", name: "Duellist", text: "Beslecht geschillen met het glazen zwaard", gear: "zwaard van gehard glas, slijpdoek, litteken met een verhaal", now: "vecht de geschillen van anderen uit" },
  { id: "spion", pri: "communicate", sec: "move", name: "Fluisteraar", text: "Handelt in wat niemand hardop zegt", gear: "holle munt, drie vermommingen, onzichtbare inkt", now: "verzamelt geheimen en verkoopt er maar enkele" },
  { id: "heler", pri: "understand", sec: "discipline", name: "Veldheler", text: "Houdt mensen in leven met weinig water", gear: "kruidenrol, botnaald, zuiveringsfles", now: "verzorgt iedereen die de vlakte overleeft" },
  { id: "bouwer", pri: "understand", sec: "move", name: "Werktuigbouwer", text: "Repareert alles, ook wat verboden is", gear: "gereedschapsgordel, zakzeiltje, half afgemaakte uitvinding", now: "houdt zeilwagens en pompen draaiend" },
  { id: "piraat", pri: "move", sec: "battle", name: "Zeilpiraat", text: "Jaagt met zeilwagens over het zout", gear: "enterhaak, signaalspiegel, gestolen kompas", now: "maakt met een zeilwagen de handelsroutes onveilig" },
  { id: "archivaris", pri: "understand", sec: "communicate", name: "Archivaris", text: "Bewaart wat machthebbers willen vergeten", gear: "geknoopt geheugenkoord, loep, bladzijde uit een verbrand boek", now: "zoekt verloren verslagen uit de tijd van de zee" },
  { id: "eigen", name: "Eigen archetype", text: "Neem naam en vaardigheden over uit je regelboek", gear: "", now: "" },
];
// Namen uit versie 1, zodat eerder bewaarde personages hun talenten houden.
const OLD_TALENTS = { storm: "Stormzin", masker: "Pokergezicht", zuinig: "Waterzuinig", tongen: "Talenknobbel", stil: "Stille tred", glas: "Glasvechter", geheugen: "IJzeren geheugen", zeil: "Zeilmeester", dieren: "Dierenvriend", markt: "Marktneus", kruid: "Kruidenkenner", leider: "Geboren leider" };
const LOOKS = [
  { id: "skin", name: "Huid", colors: ["#f1cdb4", "#dba67f", "#bd8058", "#96603f", "#6d422d", "#472a20"] },
  { id: "hair", name: "Haar", opts: ["Kort", "Lang", "Krullen", "Vlecht", "Kaal"] },
  { id: "hairc", name: "Haarkleur", colors: ["#1f171c", "#53301f", "#9c4a25", "#d3a45c", "#bdb6bd", "#8b2f55"] },
  { id: "eye", name: "Ogen", colors: ["#4a2c1b", "#8a6420", "#4c7a4a", "#6b7480", "#7a4a80"] },
  { id: "head", name: "Hoofd", opts: ["Niets", "Hoofddoek", "Kap", "Stofbril", "Diadeem"] },
  { id: "mark", name: "Kenmerk", opts: ["Geen", "Litteken", "Stippen", "Kinlijn", "Baard", "Sproeten"] },
];
const FIRST = "Aldis Besme Corvan Dahrel Elun Fenra Garo Hesper Ilvar Jessmin Korrin Lioba Marek Nuriel Orsa Pellin Quira Ravik Sefa Tamsin Ulric Vesna Wendel Yara Zorin".split(" ");
const LAST = "Askebrand Berun Dorsvloed Elzevier Glasvoet Hazelnacht Ketterwind Lorrimar Nachtzout Ombra Rozenkorst Steltloper Tolvane Verwei Vuurhals Windlezer Zandereel Zilverput".split(" ");
const TRAITS = ["Beleefd tot op het bot, en daardoor onpeilbaar", "Lacht altijd net iets te vroeg", "Houdt elke belofte, ook de domme", "Vertrouwt dieren sneller dan mensen", "Telt uitgangen voor het gaan zitten", "Nieuwsgierig op gevaarlijke momenten", "Spreekt zacht en krijgt toch gelijk", "Kan geen onrecht laten passeren"];
const AMBITIONS = ["De verdwenen zee terugvinden", "Een oude familieschuld aflossen", "De naam van een verbannen ouder zuiveren", "Ooit een stuk groen land bezitten", "Een oorlog tussen twee huizen voorkomen", "De snelste route over de vlakte in kaart brengen", "Wraak nemen zonder zelf een monster te worden", "Een leerling vinden die beter wordt"];
const SECRETS = ["Werkt al jaren voor twee kanten", "Leeft onder de naam van een dode", "Weet waar een vergeten waterader loopt", "Heeft een vijandige erfgenaam het leven gered", "Kan niet lezen en verbergt dat", "Droomt steeds over een plek die echt blijkt te bestaan", "Bezit een brief die een huis ten val kan brengen", "Liet ooit een karavaan achter in de storm"];
