BLACKOUT PROTOCOL - LAUNCHER CONFIG
===================================
Mentés: 2026-12-03 | 787 aktív mod | Project Zomboid Build 42 (app 108600) | v3

FÁJLOK
------
mods.txt                                  <- a betöltési sorrend (787 mod), ez megy a mentésbe
mods - for Zomboid-mods-default.txt       <- ugyanaz, beszédes névvel (globális lista)
workshop_ids.txt                          <- 574 workshop elem, amire fel kell iratkozni (benne a 17 Neoi elem is)
modlist.json                              <- gépi manifest: sorrend, név, workshop id, célok

configs/                                  <- a launcher által telepítendő beállítások
  install-map.json                        <- gépileg olvasható forrás -> cél lista (ez alapján másoljon a launcher)
  Zomboid/Sandbox Presets/Neoi-Suggested.cfg     <- sandbox preset (eredeti NeoiStorm értékekkel)
  Zomboid/Lua/pz_modlist_settings.cfg     <- "Blackout Protocol" mod preset (787 id, ugyanaz a sorrend)
  Zomboid/Lua/saved_builds.txt            <- trait presetek: NeoiUltimate (+ NeoiSurvivor, EOTLNEOI)
  Zomboid/Lua/keysB42.ini                 <- keybind mentés (B42)
  Zomboid/mods/default.txt                <- 787 modos globális lista
  zombie_buddy/mod_approvals.json         <- ZombieBuddy mod jóváhagyások
  game/ProjectZomboid64.bat               <- indító (PZO + ZombieBuddy agent, 8 GB heap)
  game/ProjectZomboid64.json              <- ugyanaz Steam indításhoz

discord/discohook.json                    <- kész Discohook import ("version": "d2", messages[].data)
discord/discohook-uzenet.md               <- ugyanaz kézi beillesztéshez (sima markdown)

HOVA KERÜL (configs/)
---------------------
configs/Zomboid/...            -> %USERPROFILE%\Zomboid\...          (mappaszerkezet egyezik)
configs/zombie_buddy/...       -> %USERPROFILE%\.zombie_buddy\...
configs/game/...               -> <Steam>\steamapps\common\ProjectZomboid\
mods.txt                       -> %USERPROFILE%\Zomboid\mods\default.txt
                               és  %USERPROFILE%\Zomboid\Saves\<Mode>\<Save>\mods.txt

A launcher másolás előtt minden felülírt fájlról készítsen .bak-ot.
A pz_modlist_settings.cfg-nél elég az 1 sort ("Blackout Protocol:...") hozzáfűzni,
ha a játékosnak már vannak saját presetjei - így nem vesznek el.

PRESETEK
--------
Sandbox : Neoi-Suggested           (%USERPROFILE%\Zomboid\Sandbox Presets\Neoi-Suggested.cfg)
Trait   : NeoiUltimate             (saved_builds.txt)
Mod     : Blackout Protocol        (pz_modlist_settings.cfg, 787 id = a mods.txt sorrendje)

A sandbox preset a Neoi-Suggested.cfg, eredeti NeoiStorm beállításokkal:
  NeoiStorm.ChancePerHour = 10
  NeoiStorm.SuperBias     = 35
  NeoiStorm.ForceFirst    = true

FORMÁTUM (ne változtasd)
------------------------
mods.txt: ASCII, CRLF, nincs BOM, 4 szóköz behúzás:
  VERSION = 1,
  (üres sor)
  mods
  {
      mod = <modId>,
      ...
  }
  (üres sor)
  maps
  {
  }

FONTOS: MI NINCS BENNE ÉS MIÉRT
--------------------------------
- options.ini  ->  SZÁNDÉKOSAN kimaradt: ebben van a NYELV (magyar) + felbontás + grafika.
  Ha ezt átadnánk, mindenkinél magyar lenne a UI és felülírnánk a videóbeállításait.
  Ezért csak a keysB42.ini (keybind) megy át, a grafika nem.
- modOptions.ini (MCM beállítások) -> nincs benne; enélkül a modok alapértelmezett
  értékeken indulnak. Ha kell, külön csomagoljuk.
- A mentés maga (Saves\...) nincs benne, csak a modlista.
- Helyi mod nincs a csomagban: a PZOPatchPhobosZReVaccinStub is a Workshopról jön
  (3850065537), mert a helyi másolat duplikált mod ID-t okozna.
- ZombieBuddy.jar, PZOptimEngine.jar, zbNative.dll, pzo_native64.dll -> nincsenek benne.

ISMERT KORLATOK / FIGYELMEZTETÉSEK
----------------------------------
1) A mods.txt csak SORREND + bekapcsolt lista, modot nem telepít. A workshop elemekre fel kell
   iratkozni (workshop_ids.txt). Helyi mod nincs a csomagban.
2) ProjectZomboid64.bat / .json CSAK akkor indul el, ha a játék mappájában ott van:
   ZombieBuddy.jar, PZOptimEngine.jar, zbNative.dll, pzo_native64.dll.
   Ezek nincsenek a csomagban! Ha a launcher nem telepíti őket, a .bat/.json használhatatlan.
   Ilyenkor hagyni kell a játék saját indítóját.
3) A .bat/.json 8192 MB heapet kér (Xms=Xmx), a .json AlwaysPreTouch-sal.
   8 GB alatti RAM-mal ez nem javasolt. A .bat ZGC-t, a .json G1GC-t használ.
4) A játék Program Files alatt van -> a .bat/.json felülírásához adminisztrátori jog kell.
   A Steam frissítéskor visszaállíthatja ezeket a fájlokat.
5) A .zombie_buddy/mod_approvals.json a modok JAR hash-ére hivatkozik. Ha a workshopon
   frissül egy mod, a hash nem egyezik, és a ZombieBuddy újra kérdezhet.
6) A játék csak ZÁRVA olvassa/írja a listákat. Telepítés a játék bezárása után történjen.
   Kilépéskor a játék felülírhatja a globális default.txt-et a saját listájával.
7) Függőségek: a require= sorok a mod.info-ban vannak. A loadModAfter= csak kompatibilitás.
   Néhány függőség nem aktív (a játék ezeket kihagyja, nem hiba):
   SKITTLE_LongTermPreservation <- LongTermPreservationExtended
   SpnCharCustom                <- TombBodyCustom
   FancyHandwork                <- VVA_slowdoors
8) 1 ütköző pár, mindkettő aktív: duffel_backpack <-> twistdufflebag.
9) 5 mod id két workshop elemben is létezik (PZVoxelStudioViewpoint, FixedLightOnBeltAF,
   SPNCC, SPNCCDetails, NeoiHorrorView: 3850066593 és 3850057852) -> a modlist.json a választott (legfrissebb) mappát adja meg modonként.
10) NINCS WORKSHOP ID (9 mod): TacHold Complete, marzguns, dalechieftainrv, gridrv, gridrvhost,
    modperformanceprofiler42, mzinteriorshotpursuit, ALifeStandingNPCsCarFix (és a
    modPerformanceProfiler42 duplikált írásmód). Ezeket a launchernek kézzel kell kezelnie,
    vagy a játékos a Steam Workshopból pótolja.
11) A 787-es lista a Zomboid\mods\default.txt aktuális tartalma (duplikátum nélkül). A sorrend
    NEM lett újra rendezve a játék sorter algoritmusával; a játék indításkor úgyis újrarendezi.

ELLENŐRZÉS A LAUNCHERBEN
------------------------
- 787 db "mod = " sor, 787 egyedi id, a modlist.json load_order-ja ugyanez sorrendben
- a preset 787 idja sorrendre azonos a mods.txt-tel (a launcher ezt hasonlítsa össze)
- ha egy mod id hiányzik a telepítés után, a játék kihagyja: a launcher jelezze
- a configs/ fájlok hash-e egyezzen az eredetivel (a csomagolás után ellenőrizve)
