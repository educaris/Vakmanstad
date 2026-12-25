"use strict";
// Wereldgegevens van Veshkar. Voeg gerust items toe; geef elk nieuw item een uniek id.
const ATTRS = [
  ["kracht", "Kracht"], ["lenig", "Lenigheid"], ["verstand", "Verstand"],
  ["wil", "Wilskracht"], ["charme", "Charisma"], ["zintuig", "Opmerkzaam"],
];
const POINTS = 12;   // vrij te verdelen, bovenop 1 per eigenschap
const MAX_ATTR = 5;  // vóór de bonus van je afkomst
const MAX_TALENTS = 3;

const ORIGINS = [
  { id: "morvane", name: "Huis Morvane", text: "Oude adel in torens van roze steen", bonus: "charme", cloth: "#9c2f4e", trim: "#f3c6a5", past: "groeide op in de roze torens van Huis Morvane, waar elk diner een onderhandeling is" },
  { id: "talisk", name: "Huis Talisk", text: "Krijgsheren van de noordelijke passen", bonus: "kracht", cloth: "#34406b", trim: "#c9d3e6", past: "werd gehard in de noordelijke passen, onder de vaandels van Huis Talisk" },
  { id: "karavaan", name: "Karavaanvolk", text: "Trekkers die nooit twee keer hetzelfde kamp opslaan", bonus: "lenig", cloth: "#b5652f", trim: "#f6dfae", past: "werd geboren tussen twee kampen en kent geen andere thuisbasis dan de karavaan" },
  { id: "glas", name: "Glasblazersgilde", text: "Makers van lenzen, koepels en scherpe afspraken", bonus: "verstand", cloth: "#0f6f73", trim: "#b8ece2", past: "leerde bij de ovens van het Glasblazersgilde dat geduld en vuur alles vormen" },
  { id: "koor", name: "Het Windkoor", text: "Zangers die stormen lezen en voorspellen", bonus: "zintuig", cloth: "#6a4a8c", trim: "#e2cff2", past: "leerde bij het Windkoor een storm te horen lang voordat iemand hem ziet" },
  { id: "diep", name: "Dieptegravers", text: "Putbouwers uit de steden onder de zoutkorst", bonus: "wil", cloth: "#4f5a4a", trim: "#d9d3b0", past: "zag pas op latere leeftijd de zon, na een jeugd in de steden onder het zout" },
];
const ROLES = [
  { id: "gids", name: "Zoutgids", text: "Vindt paden waar kaarten ophouden", gear: "peilstok, zonnebril van gerookt glas, kaart vol doorhalingen", now: "leidt reizigers over de vlakte" },
  { id: "gezant", name: "Gezant", text: "Sluit vrede, of stelt oorlog uit", gear: "zegelring, reisschrijfset, twee tegenstrijdige volmachten", now: "onderhandelt namens wie het meest te verliezen heeft" },
  { id: "duellist", name: "Duellist", text: "Beslecht geschillen met het glazen zwaard", gear: "zwaard van gehard glas, slijpdoek, litteken met een verhaal", now: "vecht de geschillen van anderen uit" },
  { id: "spion", name: "Fluisteraar", text: "Handelt in wat niemand hardop zegt", gear: "holle munt, drie vermommingen, onzichtbare inkt", now: "verzamelt geheimen en verkoopt er maar enkele" },
  { id: "heler", name: "Veldheler", text: "Houdt mensen in leven met weinig water", gear: "kruidenrol, botnaald, zuiveringsfles", now: "verzorgt iedereen die de vlakte overleeft" },
  { id: "bouwer", name: "Werktuigbouwer", text: "Repareert alles, ook wat verboden is", gear: "gereedschapsgordel, zakzeiltje, half afgemaakte uitvinding", now: "houdt zeilwagens en pompen draaiend" },
  { id: "piraat", name: "Zeilpiraat", text: "Jaagt met zeilwagens over het zout", gear: "enterhaak, signaalspiegel, gestolen kompas", now: "maakt met een zeilwagen de handelsroutes onveilig" },
  { id: "archivaris", name: "Archivaris", text: "Bewaart wat machthebbers willen vergeten", gear: "geknoopt geheugenkoord, loep, bladzijde uit een verbrand boek", now: "zoekt verloren verslagen uit de tijd van de zee" },
];
const TALENTS = [
  ["storm", "Stormzin", "Voelt weer een uur vooruit"], ["masker", "Pokergezicht", "Liegt zonder te knipperen"],
  ["zuinig", "Waterzuinig", "Kan dagen toe met één fles"], ["tongen", "Talenknobbel", "Pikt elk dialect snel op"],
  ["stil", "Stille tred", "Laat geen spoor na in zout"], ["glas", "Glasvechter", "Meester in snelle duels"],
  ["geheugen", "IJzeren geheugen", "Vergeet geen gezicht of getal"], ["zeil", "Zeilmeester", "Stuurt elke wagen door elke bocht"],
  ["dieren", "Dierenvriend", "Zelfs lastdieren luisteren"], ["markt", "Marktneus", "Weet wat iets echt waard is"],
  ["kruid", "Kruidenkenner", "Herkent gif en geneesmiddel"], ["leider", "Geboren leider", "Mensen volgen vanzelf"],
];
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
const DRIVES = ["De verdwenen zee terugvinden", "Een oude familieschuld aflossen", "De naam van een verbannen ouder zuiveren", "Ooit een stuk groen land bezitten", "Een oorlog tussen twee huizen voorkomen", "De snelste route over de vlakte in kaart brengen", "Wraak nemen zonder zelf een monster te worden", "Een leerling vinden die beter wordt"];
const SECRETS = ["Werkt al jaren voor twee kanten", "Leeft onder de naam van een dode", "Weet waar een vergeten waterader loopt", "Heeft een vijandige erfgenaam het leven gered", "Kan niet lezen en verbergt dat", "Droomt steeds over een plek die echt blijkt te bestaan", "Bezit een brief die een huis ten val kan brengen", "Liet ooit een karavaan achter in de storm"];
