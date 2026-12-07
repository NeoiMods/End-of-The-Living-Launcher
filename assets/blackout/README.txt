BLACKOUT PROTOCOL - LAUNCHER CONFIG (v4)
========================================
Mentes: 2026-12-07 | 624 aktiv mod | Project Zomboid Build 42 (app 108600)

Ez a csomag a TELJESEN UJRAEPITETT v4: a modlista a jatekban utoljara betoltott,
telepített modokbol all, a Mod Load Order Sorter (MLOS) sajat algoritmusaval
sorrendbe rakva. Nincs benne semmi a regi, hibas listakbol.

FILES
-----
mods.txt                                  <- a betoltesi sorrend (624 mod), ez megy a mentesbe
mods - for Zomboid-mods-default.txt       <- ugyanaz, beszedes nevvel (globalis lista)
workshop_ids.txt                          <- 528 workshop elem, amire fel kell iratkozni
modlist.json                              <- gepi manifest: sorrend, nev, workshop id, kategoriak

install-map.json                          <- gepileg olvashato forras -> cel lista (ez alapjan masol a launcher)
configs/                                  <- a launcher altal telepítendo beallitasok
  Zomboid/Sandbox Presets/Neoi-Suggested.cfg   <- az UJ Neoi-Suggested sandbox preset
  Zomboid/Lua/pz_modlist_settings.cfg     <- "Blackout REWORK" mod preset (624 id, ugyanaz a sorrend)
  Zomboid/Lua/saved_builds.txt            <- trait presetek: NeoiUltimate (+ NeoiSurvivor, EOTLNEOI, Blackout Reworked)
  Zomboid/Lua/keysB42.ini                 <- keybind mentes (B42)
  Zomboid/Lua/knox_settings.txt           <- Knox Inventory modul-kapcsolok (a pakk keszitojenek beallitasa)
  Zomboid/Lua/knox_presets/Neoi-suggested.txt <- 1300 teteles Knox preset (ugyanaz, amit a keszito hasznal)
  Zomboid/Lua/knox_presets/index.txt      <- a preset-index: a Neoi-suggested az elso, aktiv sor
  Zomboid/mods/default.txt                <- 624 modos globalis lista (ugyanaz, mint a mods.txt)
  zombie_buddy/mod_approvals.json         <- ZombieBuddy mod jovahagyasok
  game/ProjectZomboid64.bat               <- indito (PZO + ZombieBuddy agent, 8 GB heap)
  game/ProjectZomboid64.json              <- ugyanaz Steam inditashoz

HOVA KERUL (configs/)
---------------------
configs/Zomboid/...            -> %USERPROFILE%\Zomboid\...          (mappaszerkezet egyezik)
configs/zombie_buddy/...       -> %USERPROFILE%\.zombie_buddy\...
configs/game/...               -> <Steam>\steamapps\common\ProjectZomboid\
mods.txt                       -> %USERPROFILE%\Zomboid\mods\default.txt
                               es  %USERPROFILE%\Zomboid\Saves\<Mode>\<Save>\mods.txt

A launcher masolas elott minden felulirt fajlrol .bak-ot keszit.
A pz_modlist_settings.cfg-nal eleg az 1 sort ("Blackout REWORK:...") beirni,
ha a jatekosnak mar vannak sajat presetjei - igy nem vesznek el.

PRESETEK
--------
Sandbox : Neoi-Suggested            (%USERPROFILE%\Zomboid\Sandbox Presets\Neoi-Suggested.cfg)
Trait   : NeoiUltimate              (saved_builds.txt)
Mod     : Blackout REWORK            (pz_modlist_settings.cfg, 624 id = a mods.txt sorrendje)
Knox    : Neoi-suggested             (knox_presets/Neoi-suggested.txt, az index.txt-ben elso aktiv sor)
Knox beallitasok : knox_settings.txt (dashboard/hotbar/menus off, a tobbi modul on)

SORREND (hogyan keszult)
------------------------
A Project Zomboid sajat automatikus sorrendeloje, a Mod Load Order Sorter [b42]
(MLOS) logikaja szerint:
  1. ModManager / ModManagerServer / modoptions mindig elore
  2. loadFirst=on modok (a sorting_rules.txt-ben: NeoiUltimateFPS)
  3. kategoria: coreRequirement, tweaks, resource, map, vehicle, code,
     clothes, ui, other, translation
  4. loadLast=on modok hatulra
  5. abc a mod id szerint
  6. topologikus rendezes: minden require= / loadAfter= / loadBefore= fuggoseg
     elore kerul (0 megsertett fuggoseg, 0 ciklus)

FORMATUM (ne valtoztasd)
------------------------
mods.txt: ASCII, CRLF, nincs BOM, 4 szokoz behuzas:
  VERSION = 1,
  (ures sor)
  mods
  {
      mod = <modId>,
      ...
  }
  (ures sor)
  maps
  {
  }

FONTOS: MI NINCS BENNE ES MIERT
--------------------------------
- options.ini  ->  SZANDEKOSAN kimaradt: ebben van a NYELV (magyar) + felbontas + grafika.
  Ha ezt atadnank, mindenkinel magyar lenne a UI es felulirnank a video beallitasait.
- modOptions.ini (MCM beallitasok) -> nem kert; nelkule a modok alapertelmezett
  erteken indulnak.
- A mentes maga (Saves\...) nincs benne, csak a modlista.
- Nem telepitett / hianyzo mod nincs a listaban: minden id a gepen telepitett
  mod.info-bol ellenorzott.

ISMERT KORLATOK
---------------
1) A mods.txt csak SORREND + bekapcsolt lista, modot nem telepít. A workshop
   elemekre fel kell iratkozni (workshop_ids.txt). Nincs local_mods: minden mod
   a Workshoprol jon.
2) A modlista 624 mod; ha valakinek nincs feliratkozva mind, a jatek
   a hianyzo id-kre figyelmeztetest ir a konzolra, de elindul.
