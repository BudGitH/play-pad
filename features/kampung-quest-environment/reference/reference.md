# Reference photos

What the models of PLAY-033 were made from: 197 photographs from Wikimedia Commons, looked at for proportions, materials
and the parts that make a place recognisable. **No photograph is in this repository or in the game**; every shape is
modelled in `../models/*_set.py` and every sign is drawn by `js/world/env-art*.js`.

How they were used: per subject two or three views were put on one page beside the model's own render (same side, same
height of view), and the model was corrected until the outline, the rhythm of the bays and the colours agreed. Left out on
purpose: names and marks of operators and shops, the Merlion and the real dragon playground (works of known artists, possibly still protected), and
any lettering of sacred text on ornament (geometric patterns stand in its place).

Photographs under a share-alike licence (CC BY-SA) were looked at, never copied, traced or used as a texture; they are
listed here to say where a proportion or a detail comes from.

## Drawn sheets

Front, side, back or plan at one scale, sizes, colours and key details. The clinic, the shop interiors and the barber's chair were drawn
**before** modelling. The mini-mart, the things to try and the things held at the doctor's were modelled straight from
known sizes; their sheets were rendered from the finished models afterwards (`../models/sheet.py`), as the record to
compare the next change against.

| Sheet                                              | Models                                                                                   |
| -------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| [Shop interiors](shop-interiors.jpg)               | `shops_set.py`, `shopfit_set.py`; built by `js/world/shop-finish.js`, `shop-room.js`     |
| [The barber's chair and cape](barber.jpg)          | `shops_set.py` (`salon_chair`, `salon_mirror`, `salon_place`), `try_set.py` (`try_cape`) |
| [The clinic](clinic.jpg)                           | `clinic_set.py`; built by `js/world/clinic.js`                                           |
| [Held and worn at the doctor's](doctor-things.jpg) | `try_set.py`                                                                             |
| [The mini-mart](mini-mart.jpg)                     | `corner_set.py`; built by `js/world/corner-shops.js`                                     |
| [Things to try](things-to-try.jpg)                 | `try_set.py`; shown by `js/game/visit-show.js`                                           |

## Al-Masjid an-Nabawi (`madinah_set.py`)

- [Abdulbari ath-Thubaity delivering sermon at Prophet's Mosque Medina](https://commons.wikimedia.org/wiki/File:Abdulbari_ath-Thubaity_delivering_sermon_at_Prophet%27s_Mosque_Medina.jpg), unknown author, CC BY-SA 4.0
- [Al-Baqi Cemetery 2021](https://commons.wikimedia.org/wiki/File:Al-Baqi_Cemetery_2021.jpg), Saleh Al Hussain, CC BY 4.0
- [Al-Masjid al-Nabawī al-Sharīf Original Construction 1 AH](https://commons.wikimedia.org/wiki/File:Al-Masjid_al-Nabaw%C4%AB_al-Shar%C4%ABf_Original_Construction_1_AH.jpg), SPQR10, CC0
- [Al-Masjid an Nabawi](https://commons.wikimedia.org/wiki/File:Al-Masjid_an_Nabawi.jpg), Meshari Alawfi, CC BY 4.0

## Barber's chair (`shops_set.py`, `try_set.py`)

The side view on the drawn sheet is the public-domain catalogue drawing.

- [Antique 'Star' model barber chair](https://commons.wikimedia.org/wiki/File:Antique_%27Star%27_model_barber_chair.jpg), Eric Polk, CC BY-SA 4.0
- [Antique 'Star' model barber chair footplate](https://commons.wikimedia.org/wiki/File:Antique_%27Star%27_model_barber_chair_footplate.jpg), Eric Polk, CC BY-SA 4.0
- [Antique 'Star' model barber chair plaque](https://commons.wikimedia.org/wiki/File:Antique_%27Star%27_model_barber_chair_plaque.jpg), Eric Polk, CC BY-SA 4.0
- [Kochs' Gold Medal Hydraulic Barbers' Chair No. 23](https://commons.wikimedia.org/wiki/File:Kochs%27_Gold_Medal_Hydraulic_Barbers%27_Chair_No._23.jpg), unknown author, Public domain
- [MOHAI - J. N. Hooper's Barber Shop - A](https://commons.wikimedia.org/wiki/File:MOHAI_-_J._N._Hooper%27s_Barber_Shop_-_A.jpg), Joe Mabel, CC BY-SA 3.0
- [Scottsdale-1905 Barber Chair](https://commons.wikimedia.org/wiki/File:Scottsdale-1905_Barber_Chair.jpg), Marine 69-71, CC BY-SA 4.0

## Bay front, hotel and wheel, simplified (`gelam_set.py`)

- [2011-12-17 Singapore 05](https://commons.wikimedia.org/wiki/File:2011-12-17_Singapore_05.JPG), Gareth Wyn Jones, CC BY-SA 4.0
- [2016 Singapur, Downtown Core, Marina Bay Sands (04)](https://commons.wikimedia.org/wiki/File:2016_Singapur,_Downtown_Core,_Marina_Bay_Sands_%2804%29.jpg), Marcin Konsek, CC BY-SA 4.0
- [20190819 Marina Bay Sands-3](https://commons.wikimedia.org/wiki/File:20190819_Marina_Bay_Sands-3.jpg), Balon Greyjoy, CC0
- [Building - panoramio (48)](https://commons.wikimedia.org/wiki/File:Building_-_panoramio_%2848%29.jpg), ---=XEON=---, CC BY 3.0
- [Infinity pool marina bay sands](https://commons.wikimedia.org/wiki/File:Infinity_pool_marina_bay_sands.jpg), Lennart Momo, CC BY-SA 4.0
- ["Singapore Flyer" นายกรัฐมนตรีและคณะ เข - Flickr - Abhisit Vejjajiva](https://commons.wikimedia.org/wiki/File:%22Singapore_Flyer%22_%E0%B8%99%E0%B8%B2%E0%B8%A2%E0%B8%81%E0%B8%A3%E0%B8%B1%E0%B8%90%E0%B8%A1%E0%B8%99%E0%B8%95%E0%B8%A3%E0%B8%B5%E0%B9%81%E0%B8%A5%E0%B8%B0%E0%B8%84%E0%B8%93%E0%B8%B0_%E0%B9%80%E0%B8%82_-_Flickr_-_Abhisit_Vejjajiva.jpg), Government of Thailand, CC BY 2.0
- [Captain Explorer DUKWs in Singapore Flyer 20130209a](https://commons.wikimedia.org/wiki/File:Captain_Explorer_DUKWs_in_Singapore_Flyer_20130209a.JPG), 玄史生, CC0
- [MajesticSingaporeFlyer](https://commons.wikimedia.org/wiki/File:MajesticSingaporeFlyer.jpg), Josh, CC BY-SA 4.0

## Bus shelter (`street_set.py`)

- [After Farrer Park Station Exit G bus stop 11-11-2023(2)](https://commons.wikimedia.org/wiki/File:After_Farrer_Park_Station_Exit_G_bus_stop_11-11-2023%282%29.jpg), LN9267, CC BY-SA 4.0
- [After Woodlands Waterfront Park bus stop 15-05-2024](https://commons.wikimedia.org/wiki/File:After_Woodlands_Waterfront_Park_bus_stop_15-05-2024.jpg), LN9267, CC BY-SA 4.0
- [Bedok Station Exit B bus stop 03-12-2024](https://commons.wikimedia.org/wiki/File:Bedok_Station_Exit_B_bus_stop_03-12-2024.jpg), LN9267, CC BY-SA 4.0

## The clinic (`clinic_set.py`)

- [RD CFDL-Lytle Community Health Center - Community Facility Direct Loan (20171205-RD-LSC-0177)](https://commons.wikimedia.org/wiki/File:RD_CFDL-Lytle_Community_Health_Center_-_Community_Facility_Direct_Loan_%2820171205-RD-LSC-0177%29.jpg), USDAgov, Public domain

## Covered walkway (`street_set.py`)

- [Ampel-Singapur-01-fws](https://commons.wikimedia.org/wiki/File:Ampel-Singapur-01-fws.jpg), Kryp, CC0
- [Singpapore Sports Hub to Kallang road 06-08-2025(12)](https://commons.wikimedia.org/wiki/File:Singpapore_Sports_Hub_to_Kallang_road_06-08-2025%2812%29.jpg), LN9267, CC BY-SA 4.0
- [To Marina Bay Cruise Centre 05-12-2024(1)](https://commons.wikimedia.org/wiki/File:To_Marina_Bay_Cruise_Centre_05-12-2024%281%29.jpg), LN9267, CC BY-SA 4.0

## Elevated MRT stations: roofs, viaduct, portals (`station_set.py`)

- [(SGP-Singapore) Eunos MRT Station Exterior 2026-09-25 - 1](https://commons.wikimedia.org/wiki/File:%28SGP-Singapore%29_Eunos_MRT_Station_Exterior_2026-09-25_-_1.jpg), S5A-0043, CC BY 4.0
- [Eunos MRT Station External 202406](https://commons.wikimedia.org/wiki/File:Eunos_MRT_Station_External_202406.jpg), Fanz226, CC BY-SA 4.0
- [Eunos Station 2](https://commons.wikimedia.org/wiki/File:Eunos_Station_2.jpg), Fanz226, CC BY-SA 4.0
- [EW7 Eunos Exit A 20200808 124755](https://commons.wikimedia.org/wiki/File:EW7_Eunos_Exit_A_20200808_124755.jpg), ZKang123, CC BY-SA 4.0
- [EW17 Tiong Bahru MRT Platform A 20200918 172007](https://commons.wikimedia.org/wiki/File:EW17_Tiong_Bahru_MRT_Platform_A_20200918_172007.jpg), ZKang123, CC BY-SA 4.0
- [EW17 Tiong Bahru MRT Platform A 20200918 172037](https://commons.wikimedia.org/wiki/File:EW17_Tiong_Bahru_MRT_Platform_A_20200918_172037.jpg), ZKang123, CC BY-SA 4.0
- [EW17 Tiong Bahru MRT Platform A 20220429 181417](https://commons.wikimedia.org/wiki/File:EW17_Tiong_Bahru_MRT_Platform_A_20220429_181417.jpg), ZKang123, CC BY-SA 4.0
- [A View of Paya Lebar MRT Station from SingPost Headquarters – Singapore (4307995](https://commons.wikimedia.org/wiki/File:A_View_of_Paya_Lebar_MRT_Station_from_SingPost_Headquarters_%E2%80%93_Singapore_%284307995419%29.jpg), William Cho, CC BY-SA 2.0
- [CC9PayaLebar](https://commons.wikimedia.org/wiki/File:CC9PayaLebar.jpg), T201911, Public domain
- [Circle Line - Paya Lebar MRT works 20060402](https://commons.wikimedia.org/wiki/File:Circle_Line_-_Paya_Lebar_MRT_works_20060402.JPG), not stated, CC BY-SA 3.0
- [EW8 CC9 Paya Lebar (5477737213)](https://commons.wikimedia.org/wiki/File:EW8_CC9_Paya_Lebar_%285477737213%29.jpg), hjbyeo, CC BY 2.0

## Gelam lanes and murals (`gelam_set.py`)

- [A Walk in Haji Lane 01](https://commons.wikimedia.org/wiki/File:A_Walk_in_Haji_Lane_01.jpg), NyonyaLee888, CC BY-SA 4.0
- [Back Alleyway at Bugis Haji Lane in Singapore - Ypphotography](https://commons.wikimedia.org/wiki/File:Back_Alleyway_at_Bugis_Haji_Lane_in_Singapore_-_Ypphotography.jpg), Phuan Yan Penh, CC BY-SA 4.0
- [Haji Zenith (204713755)](https://commons.wikimedia.org/wiki/File:Haji_Zenith_%28204713755%29.jpeg), Adrian Gigante, CC BY 3.0

## Gelam's mosque, in the manner of the area's domed mosques (`gelam_set.py`)

- [Ablution area of the Sultan Mosque](https://commons.wikimedia.org/wiki/File:Ablution_area_of_the_Sultan_Mosque.jpg), M. Adrian Jurhami, CC BY 4.0
- [Colours of Sultan Mosque](https://commons.wikimedia.org/wiki/File:Colours_of_Sultan_Mosque.jpg), Rikoshots, CC BY-SA 4.0
- [Evening Street Scene outside Masjid Sultan - Kampong Glam - Singapore (356089473](https://commons.wikimedia.org/wiki/File:Evening_Street_Scene_outside_Masjid_Sultan_-_Kampong_Glam_-_Singapore_%2835608947356%29.jpg), Adam Jones from Kelowna, BC, Canada, CC BY-SA 2.0
- [Hari Raya prayers at Sultan Mosque 2026](https://commons.wikimedia.org/wiki/File:Hari_Raya_prayers_at_Sultan_Mosque_2026.jpg), WONG CHEK POH, CC BY-SA 4.0
- [Inside the main prayer hall of the Sultan Mosque](https://commons.wikimedia.org/wiki/File:Inside_the_main_prayer_hall_of_the_Sultan_Mosque.jpg), M. Adrian Jurhami, CC BY 4.0
- [Kampong Glam - Masjid Sultan from Bussorah St](https://commons.wikimedia.org/wiki/File:Kampong_Glam_-_Masjid_Sultan_from_Bussorah_St.jpg), Orderinchaos, CC BY-SA 4.0

## Hawker stalls and kitchens (`cook_set.py`)

- [Bak-chor-mee](https://commons.wikimedia.org/wiki/File:Bak-chor-mee.jpg), JB Macatulad, CC BY-SA 4.0
- [Jalan Benaan Kapal Food Centre](https://commons.wikimedia.org/wiki/File:Jalan_Benaan_Kapal_Food_Centre.jpg), Kbseah, CC BY-SA 4.0
- [Near Soon Lee Bus Depot hawker centre 05-12-2024(2)](https://commons.wikimedia.org/wiki/File:Near_Soon_Lee_Bus_Depot_hawker_centre_05-12-2024%282%29.jpg), LN9267, CC BY-SA 4.0
- [Singapore-1973-74-WUS08143](https://commons.wikimedia.org/wiki/File:Singapore-1973-74-WUS08143.jpg), Rainer Halama, CC BY-SA 4.0

## Heritage house and museum (`gelam_set.py`)

- [Gold pending (Malay belt buckles) from the Riau–Lingga Sultanate 03](https://commons.wikimedia.org/wiki/File:Gold_pending_%28Malay_belt_buckles%29_from_the_Riau%E2%80%93Lingga_Sultanate_03.jpg), Qhairy, CC0
- [Languages and scripts across the Malay Archipelago display at the Malay Heritage](https://commons.wikimedia.org/wiki/File:Languages_and_scripts_across_the_Malay_Archipelago_display_at_the_Malay_Heritage_Centre,_Singapore_02.jpg), Qhairy, CC0
- [MHC PreOpening 007](https://commons.wikimedia.org/wiki/File:MHC_PreOpening_007.jpg), TamanWarisanMelayu, CC BY-SA 3.0
- [2016 Singapur, Kampong Glam, Centrum Dziedzictwa Malajskiego, Dawny Pałac Kampon](https://commons.wikimedia.org/wiki/File:2016_Singapur,_Kampong_Glam,_Centrum_Dziedzictwa_Malajskiego,_Dawny_Pa%C5%82ac_Kampong_Glam_%2801%29.jpg), Marcin Konsek, CC BY-SA 4.0
- [Istana Kampong Glam, Singapore, at dusk - 20121025](https://commons.wikimedia.org/wiki/File:Istana_Kampong_Glam,_Singapore,_at_dusk_-_20121025.jpg), Erwin Soo., CC BY 2.0
- [Pesta Pecah Panggung, Malay Heritage Centre, Singapore, 2026-04-26 (11)](https://commons.wikimedia.org/wiki/File:Pesta_Pecah_Panggung,_Malay_Heritage_Centre,_Singapore,_2026-04-26_%2811%29.jpg), Btcprox, CC BY-SA 4.0

## High-speed railway stations of Makkah and Madinah (`hijaz_set.py`)

- [Haramain High Speed Railway Station Interior 2022](https://commons.wikimedia.org/wiki/File:Haramain_High_Speed_Railway_Station_Interior_2022.jpg), amanderson2, CC BY 2.0
- [Innotrans 2018, Berlin ( 1070487)](https://commons.wikimedia.org/wiki/File:Innotrans_2018,_Berlin_%28_1070487%29.jpg), Matti Blume, CC BY-SA 4.0
- [قطار الحرمين 2023](https://commons.wikimedia.org/wiki/File:%D9%82%D8%B7%D8%A7%D8%B1_%D8%A7%D9%84%D8%AD%D8%B1%D9%85%D9%8A%D9%86_2023.jpg), وكالة الأنباء السعودية, CC BY-SA 4.0
- [قطار الحرمين الشريفين](https://commons.wikimedia.org/wiki/File:%D9%82%D8%B7%D8%A7%D8%B1_%D8%A7%D9%84%D8%AD%D8%B1%D9%85%D9%8A%D9%86_%D8%A7%D9%84%D8%B4%D8%B1%D9%8A%D9%81%D9%8A%D9%86.jpg), Glory20, CC BY-SA 4.0
- [メディナ駅のホーム](https://commons.wikimedia.org/wiki/File:%E3%83%A1%E3%83%87%E3%82%A3%E3%83%8A%E9%A7%85%E3%81%AE%E3%83%9B%E3%83%BC%E3%83%A0.jpg), Virtual trip, CC BY 4.0
- [メディナ駅の駅構内](https://commons.wikimedia.org/wiki/File:%E3%83%A1%E3%83%87%E3%82%A3%E3%83%8A%E9%A7%85%E3%81%AE%E9%A7%85%E6%A7%8B%E5%86%85.jpg), Virtual trip, CC BY 4.0
- [メディナ駅の駅舎](https://commons.wikimedia.org/wiki/File:%E3%83%A1%E3%83%87%E3%82%A3%E3%83%8A%E9%A7%85%E3%81%AE%E9%A7%85%E8%88%8E.jpg), Virtual trip, CC BY 4.0

## Houses and squares of the Hijaz (`hijaz_set.py`)

- [Shubra Palace, 1905, al-Taif, Saudi Arabia](https://commons.wikimedia.org/wiki/File:Shubra_Palace,_1905,_al-Taif,_Saudi_Arabia.jpg), Richard Mortel, CC BY 2.0
- [Shubra Palace, 1905, al-Taif, Saudi Arabia (2)](https://commons.wikimedia.org/wiki/File:Shubra_Palace,_1905,_al-Taif,_Saudi_Arabia_%282%29.jpg), Richard Mortel, CC BY 2.0
- [Shubra Palace, 1905, al-Taif, Saudi Arabia (5)](https://commons.wikimedia.org/wiki/File:Shubra_Palace,_1905,_al-Taif,_Saudi_Arabia_%285%29.jpg), Richard Mortel, CC BY 2.0
- [Shubra Palace, 1905, al-Taif, Saudi Arabia (6)](https://commons.wikimedia.org/wiki/File:Shubra_Palace,_1905,_al-Taif,_Saudi_Arabia_%286%29.jpg), Richard Mortel, CC BY 2.0

## Jamarat bridge (`madinah_set.py`)

- [AL Jamarat 26](https://commons.wikimedia.org/wiki/File:AL_Jamarat_26.JPG), Aiman titi, CC BY-SA 3.0
- [The sprawling Jamarat bridge - Flickr - Al Jazeera English](https://commons.wikimedia.org/wiki/File:The_sprawling_Jamarat_bridge_-_Flickr_-_Al_Jazeera_English.jpg), Al Jazeera English, CC BY-SA 2.0
- [The way to Jamarat Bridge 3](https://commons.wikimedia.org/wiki/File:The_way_to_Jamarat_Bridge_3.JPG), Aiman titi, CC BY-SA 3.0

## Kaaba, hijr and maqam (`haram_set.py`)

- [A golden gate](https://commons.wikimedia.org/wiki/File:A_golden_gate.jpg), omar_chatriwala, CC BY 2.0
- [Edited Khalili Collection Hajj and Arts of Pilgrimage txt 0039a Panel from the H](https://commons.wikimedia.org/wiki/File:Edited_Khalili_Collection_Hajj_and_Arts_of_Pilgrimage_txt_0039a_Panel_from_the_Hizam%28or_Belt%29_of_the_Kaabah-early20thcentCE_ccbysa3.0.jpg), Original textile artist: Unknown; original media f, CC BY-SA 3.0
- [Khalili Collection Hajj and Arts of Pilgrimage (Quraysh)](https://commons.wikimedia.org/wiki/File:Khalili_Collection_Hajj_and_Arts_of_Pilgrimage_%28Quraysh%29.jpg), Khalili Collections, CC BY-SA 3.0 igo
- [Pilgrims begin this year's Hajj rituals with a circumambulation of the Kaaba (20](https://commons.wikimedia.org/wiki/File:Pilgrims_begin_this_year%27s_Hajj_rituals_with_a_circumambulation_of_the_Kaaba_%282025%29.jpg), unknown author, CC BY-SA 4.0
- [Direction-Kaaba](https://commons.wikimedia.org/wiki/File:Direction-Kaaba.jpg), Qibla-direction, CC0
- [Edited 16x9 Quran Only Khalili Collection Hajj and Arts of Pilgrimage txt 0039b-](https://commons.wikimedia.org/wiki/File:Edited_16x9_Quran_Only_Khalili_Collection_Hajj_and_Arts_of_Pilgrimage_txt_0039b-19th_Cent._Panel_from_the_Sitarah_of_the_Door_of_the_Ka%27bah_ccbysa3.0.jpg), Original textile artist: Unknown; original media f, CC BY 3.0
- [Edited Great Mosque of Mecca1 5-2019-ccsa4.0 (cropped)](https://commons.wikimedia.org/wiki/File:Edited_Great_Mosque_of_Mecca1_5-2019-ccsa4.0_%28cropped%29.jpg), Saudipics.com, CC BY-SA 4.0
- [Edited Great Mosque of Mecca1 5-2019-ccsa4.0](https://commons.wikimedia.org/wiki/File:Edited_Great_Mosque_of_Mecca1_5-2019-ccsa4.0.jpg), Saudipics.com archived url:https://web.archive.org, CC BY-SA 4.0

## Library front (`street_set.py`, `town_set.py`)

- [Singapore (SG), Capitol Theatre -- 2019 -- 194029](https://commons.wikimedia.org/wiki/File:Singapore_%28SG%29,_Capitol_Theatre_--_2019_--_194029.jpg), Dietmar Rabich, CC BY-SA 4.0
- [Singapore (SG), Marina Bay Street Circuit, F1 Pit Building -- 2019 -- 4478](https://commons.wikimedia.org/wiki/File:Singapore_%28SG%29,_Marina_Bay_Street_Circuit,_F1_Pit_Building_--_2019_--_4478.jpg), Dietmar Rabich, CC BY-SA 4.0
- [Singapore (SG), View from Marina Bay Sands, Singapore Flyer -- 2019 -- 4720](https://commons.wikimedia.org/wiki/File:Singapore_%28SG%29,_View_from_Marina_Bay_Sands,_Singapore_Flyer_--_2019_--_4720.jpg), Dietmar Rabich, CC BY-SA 4.0

## MRT fare gates (`mrt_set.py`)

- [NS25 EW14 Raffles Place MRT Concourse 20220708 133236](https://commons.wikimedia.org/wiki/File:NS25_EW14_Raffles_Place_MRT_Concourse_20220708_133236.jpg), ZKang123, CC BY-SA 4.0
- [NS25 EW14 Raffles Place MRT Concourse 20220708 133640](https://commons.wikimedia.org/wiki/File:NS25_EW14_Raffles_Place_MRT_Concourse_20220708_133640.jpg), ZKang123, CC BY-SA 4.0
- [NS26 EW14 Raffles Place MRT concourse 20200918 152451](https://commons.wikimedia.org/wiki/File:NS26_EW14_Raffles_Place_MRT_concourse_20200918_152451.jpg), zhenkang, CC BY-SA 4.0
- [NS26 EW14 Raffles Place MRT Concourse 20211219 145035](https://commons.wikimedia.org/wiki/File:NS26_EW14_Raffles_Place_MRT_Concourse_20211219_145035.jpg), ZKang123, CC BY-SA 4.0
- [NS26 EW14 Raffles Place MRT concourse 20220331 182903](https://commons.wikimedia.org/wiki/File:NS26_EW14_Raffles_Place_MRT_concourse_20220331_182903.jpg), ZKang123, CC BY-SA 4.0
- [NS26 EW14 Raffles Place MRT Concourse and artwork 20211219 144310](https://commons.wikimedia.org/wiki/File:NS26_EW14_Raffles_Place_MRT_Concourse_and_artwork_20211219_144310.jpg), ZKang123, CC BY-SA 4.0
- [Clementi MRT Station Concourse](https://commons.wikimedia.org/wiki/File:Clementi_MRT_Station_Concourse.jpeg), not stated, CC BY-SA 4.0
- [Clementi MRT Station-NewExit (Faregates)](https://commons.wikimedia.org/wiki/File:Clementi_MRT_Station-NewExit_%28Faregates%29.jpg), CCL-DTL, CC BY-SA 4.0
- [Clementi MRT Station-NewExit (Inside-PaidArea)](https://commons.wikimedia.org/wiki/File:Clementi_MRT_Station-NewExit_%28Inside-PaidArea%29.jpg), CCL-DTL, CC BY-SA 4.0
- [Clementi Station concourse 07-08-2025(1)](https://commons.wikimedia.org/wiki/File:Clementi_Station_concourse_07-08-2025%281%29.jpg), LN9267, CC BY-SA 4.0
- [Clementi Station concourse 07-08-2025(2)](https://commons.wikimedia.org/wiki/File:Clementi_Station_concourse_07-08-2025%282%29.jpg), LN9267, CC BY-SA 4.0

## MRT train (`station_set.py`)

- [(SGP-Singapore) East-West Line Alstom Movia R151 1871-1872 @ Eunos 2026-08-07](https://commons.wikimedia.org/wiki/File:%28SGP-Singapore%29_East-West_Line_Alstom_Movia_R151_1871-1872_@_Eunos_2026-08-07.jpg), S5A-0043, CC BY 4.0
- [Alstom Movia R151 0125](https://commons.wikimedia.org/wiki/File:Alstom_Movia_R151_0125.jpg), 33Loading, CC BY-SA 4.0
- [Alstom Movia R151 Interior 20230611 161205](https://commons.wikimedia.org/wiki/File:Alstom_Movia_R151_Interior_20230611_161205.jpg), ZKang123, CC BY-SA 4.0

## Mall front (`street_set.py`)

- [Starhub Shop, Tampines](https://commons.wikimedia.org/wiki/File:Starhub_Shop,_Tampines.jpg), Earthkingfather, CC BY-SA 4.0
- [Tampines Mall, Singapore](https://commons.wikimedia.org/wiki/File:Tampines_Mall,_Singapore.jpg), cattan2011, CC BY 2.0

## Masjid al-Haram: bays, gates, minarets (`haram_set.py`)

- [Al Masjid Al Haram - panoramio](https://commons.wikimedia.org/wiki/File:Al_Masjid_Al_Haram_-_panoramio.jpg), Tevfik Teker, CC BY 3.0
- [Entrance Mecca mosque](https://commons.wikimedia.org/wiki/File:Entrance_Mecca_mosque.JPG), Md iet, CC BY-SA 4.0
- [Haram 28-02-2012 - panoramio](https://commons.wikimedia.org/wiki/File:Haram_28-02-2012_-_panoramio.jpg), ahmetyetkin1, CC BY 3.0
- [Haram minaret](https://commons.wikimedia.org/wiki/File:Haram_minaret.jpg), Yousefmadari at ml.wikipedia, Public domain
- [Main door haram](https://commons.wikimedia.org/wiki/File:Main_door_haram.jpg), yousefmadari, Public domain
- [Halaq at Masjid al-Haram, 6 April 2015, Makkah, Saudi Arabia](https://commons.wikimedia.org/wiki/File:Halaq_at_Masjid_al-Haram,_6_April_2015,_Makkah,_Saudi_Arabia.jpg), Mohammed Tawsif Salam, CC BY-SA 3.0
- [Masjed Haram from tower](https://commons.wikimedia.org/wiki/File:Masjed_Haram_from_tower.jpg), Swerveut (talk), CC BY-SA 3.0
- [Masjid al-Ḥaram 1](https://commons.wikimedia.org/wiki/File:Masjid_al-%E1%B8%A4aram_1.jpg), Tahir mq, CC BY-SA 4.0

## Platform screen doors, seats, signs (`mrt_set.py`)

- [NS9 TE2 Woodlands exterior](https://commons.wikimedia.org/wiki/File:NS9_TE2_Woodlands_exterior.jpg), zhenkang, CC BY-SA 4.0
- [NS9 TE2 Woodlands MRT Exterior 1](https://commons.wikimedia.org/wiki/File:NS9_TE2_Woodlands_MRT_Exterior_1.jpg), zhenkang, CC BY-SA 4.0
- [NS9 TE2 Woodlands MRT Exterior 20201118 113836](https://commons.wikimedia.org/wiki/File:NS9_TE2_Woodlands_MRT_Exterior_20201118_113836.jpg), ZKang123, CC BY-SA 4.0
- [NS9 TE2 Woodlands MRT Exterior 20201118 113912](https://commons.wikimedia.org/wiki/File:NS9_TE2_Woodlands_MRT_Exterior_20201118_113912.jpg), ZKang123, CC BY-SA 4.0

## Playground equipment (`play_set.py`)

- [Dragon playground in front of Block 28 Toa Payoh Lorong 6](https://commons.wikimedia.org/wiki/File:Dragon_playground_in_front_of_Block_28_Toa_Payoh_Lorong_6.jpg), Jimmy Tan, CC BY 2.0
- [Original "Toa Payoh Dragon Playground", Singapore (2025) - img 07](https://commons.wikimedia.org/wiki/File:Original_%22Toa_Payoh_Dragon_Playground%22,_Singapore_%282025%29_-_img_07.jpg), Chainwit., CC BY 4.0
- [Dragon Playground](https://commons.wikimedia.org/wiki/File:Dragon_Playground.jpg), MardianaAlias, CC BY-SA 4.0
- [MacPhersonSG2](https://commons.wikimedia.org/wiki/File:MacPhersonSG2.jpg), Araneulsine, CC BY-SA 4.0

## Quba mosque (`madinah_set.py`)

- [Madina trip 67](https://commons.wikimedia.org/wiki/File:Madina_trip_67.jpg), Ashashyou, CC BY-SA 4.0
- [Masjid Quba (Umroh Ramadhan 2023)-4](https://commons.wikimedia.org/wiki/File:Masjid_Quba_%28Umroh_Ramadhan_2023%29-4.jpg), Indonesiagood, CC BY 4.0
- [Mezquita de Quba, Medina, Arabia Saudita, 2025-05-22, DD 13-15 HDR](https://commons.wikimedia.org/wiki/File:Mezquita_de_Quba,_Medina,_Arabia_Saudita,_2025-05-22,_DD_13-15_HDR.jpg), Diego Delso, CC BY-SA 4.0
- [Masjid al-Quba (6171318123)](https://commons.wikimedia.org/wiki/File:Masjid_al-Quba_%286171318123%29.jpg), Basheer Olakara, CC BY 2.0
- [Quba Masjid - panoramio](https://commons.wikimedia.org/wiki/File:Quba_Masjid_-_panoramio.jpg), collage bird's eye v…, CC BY-SA 3.0
- [Quba Mosque - panoramio](https://commons.wikimedia.org/wiki/File:Quba_Mosque_-_panoramio.jpg), Tevfik Teker, CC BY 3.0

## Rawashin, the wooden bays of Hijazi houses (`hijaz_set.py`)

- [AlBalad CoralHouses](https://commons.wikimedia.org/wiki/File:AlBalad_CoralHouses.JPG), User:Jpatokal, CC BY-SA 4.0
- [Al-Balad, Jeddah](https://commons.wikimedia.org/wiki/File:Al-Balad,_Jeddah.jpg), Tahir mq, CC BY-SA 4.0
- [Al-Balad, Yeda, Arabia Saudita, 2025-05-24, DD 08](https://commons.wikimedia.org/wiki/File:Al-Balad,_Yeda,_Arabia_Saudita,_2025-05-24,_DD_08.jpg), Diego Delso, CC BY-SA 4.0
- [Al-Balad, Yeda, Arabia Saudita, 2025-05-24, DD 09](https://commons.wikimedia.org/wiki/File:Al-Balad,_Yeda,_Arabia_Saudita,_2025-05-24,_DD_09.jpg), Diego Delso, CC BY-SA 4.0
- [Al-Balad, Yeda, Arabia Saudita, 2025-05-24, DD 10](https://commons.wikimedia.org/wiki/File:Al-Balad,_Yeda,_Arabia_Saudita,_2025-05-24,_DD_10.jpg), Diego Delso, CC BY-SA 4.0
- [Al-Balad, Yeda, Arabia Saudita, 2025-05-24, DD 11](https://commons.wikimedia.org/wiki/File:Al-Balad,_Yeda,_Arabia_Saudita,_2025-05-24,_DD_11.jpg), Diego Delso, CC BY-SA 4.0
- [Al-Balad, Yeda, Arabia Saudita, 2025-05-24, DD 12](https://commons.wikimedia.org/wiki/File:Al-Balad,_Yeda,_Arabia_Saudita,_2025-05-24,_DD_12.jpg), Diego Delso, CC BY-SA 4.0
- [Al-Balad, Yeda, Arabia Saudita, 2025-05-24, DD 13](https://commons.wikimedia.org/wiki/File:Al-Balad,_Yeda,_Arabia_Saudita,_2025-05-24,_DD_13.jpg), Diego Delso, CC BY-SA 4.0
- [Ornate Rawasheen Adorn Old Madinah Houses (2025)](https://commons.wikimedia.org/wiki/File:Ornate_Rawasheen_Adorn_Old_Madinah_Houses_%282025%29.jpg), Saudi Press Agency (SPA), CC BY-SA 4.0
- [Rawasheen; A Model of Traditional Saudi Wooden Architecture in Historic Jeddah, ](https://commons.wikimedia.org/wiki/File:Rawasheen;_A_Model_of_Traditional_Saudi_Wooden_Architecture_in_Historic_Jeddah,_Saudi_Arabia_%282025%29.jpg), Saudi press Agency (SPA), CC BY-SA 4.0
- [Bab Jadid, Historic Jeddah (2023)](https://commons.wikimedia.org/wiki/File:Bab_Jadid,_Historic_Jeddah_%282023%29.jpg), Saudi Press Agency (SPA), CC BY-SA 4.0
- [Dikkah sitting in Old Jeddah (Al Balad), Saudi Arabia in November 2022 (cropped)](https://commons.wikimedia.org/wiki/File:Dikkah_sitting_in_Old_Jeddah_%28Al_Balad%29,_Saudi_Arabia_in_November_2022_%28cropped%29.jpg), Anne and David, Public domain

## More photos: bookshop (`shops_set.py`)

- [Second-hand Bookshop](https://commons.wikimedia.org/wiki/File:Second-hand_Bookshop.jpg), five seventh, CC BY 2.0
- [Paris - A bookshop - 2697](https://commons.wikimedia.org/wiki/File:Paris_-_A_bookshop_-_2697.jpg), Jorge Royan, CC BY-SA 3.0

## More photos: dates (`shops_set.py`)

- [Medina dates market](https://commons.wikimedia.org/wiki/File:Medina_dates_market.JPG), Adiput (talk), Public domain

## More photos: jewellery (`shops_set.py`)

- [Lascar The Gold Souk (4608280708)](https://commons.wikimedia.org/wiki/File:Lascar_The_Gold_Souk_%284608280708%29.jpg), Jorge Láscar from Australia, CC BY 2.0
- [Dubai Gold Souk on 9 May 2007 Pict 2](https://commons.wikimedia.org/wiki/File:Dubai_Gold_Souk_on_9_May_2007_Pict_2.jpg), Imre Solt, CC BY-SA 3.0

## More photos: hotels in Madinah (`madinah_set.py`)

- [Hotel Marrakech, Old Medina Tetouan](https://commons.wikimedia.org/wiki/File:Hotel_Marrakech,_Old_Medina_Tetouan.jpg), Ideophagous, CC BY-SA 4.0
- [Hotel Marrakech, Old Medina Tetouan 2](https://commons.wikimedia.org/wiki/File:Hotel_Marrakech,_Old_Medina_Tetouan_2.jpg), Ideophagous, CC BY-SA 4.0
- [Hotel les Amis Casablanca Medina](https://commons.wikimedia.org/wiki/File:Hotel_les_Amis_Casablanca_Medina.jpg), Ideophagous, CC BY-SA 4.0
- [Medina del Campo - Hotel La Mota](https://commons.wikimedia.org/wiki/File:Medina_del_Campo_-_Hotel_La_Mota.jpg), Zarateman, CC0

## More photos: lamps and lanterns (`shops_set.py`)

- [Lantern souk in Marrakech](https://commons.wikimedia.org/wiki/File:Lantern_souk_in_Marrakech.jpg), PennyLane24, CC BY-SA 4.0
- [Oriental hanging lanterns. Souk Haddadine, Marrakech Medina, Morocco](https://commons.wikimedia.org/wiki/File:Oriental_hanging_lanterns._Souk_Haddadine,_Marrakech_Medina,_Morocco.jpg), Petar Milošević, CC BY-SA 4.0
- [Oriental hanging lanterns. Souk Haddadine, Marrakech Medina (سوق الحدادين مراكش)](https://commons.wikimedia.org/wiki/File:Oriental_hanging_lanterns._Souk_Haddadine,_Marrakech_Medina_%28%D8%B3%D9%88%D9%82_%D8%A7%D9%84%D8%AD%D8%AF%D8%A7%D8%AF%D9%8A%D9%86_%D9%85%D8%B1%D8%A7%D9%83%D8%B4%29.jpg), Petar Milošević, CC BY-SA 4.0

## More photos: lotus pond (`gelam_set.py`)

- [Lotus Pond, Chinese Garden, Singapore 202409](https://commons.wikimedia.org/wiki/File:Lotus_Pond,_Chinese_Garden,_Singapore_202409.jpg), FN-082, CC BY-SA 4.0
- [Lotus at the Open Theater Pond in Singapore Botanical Garders (3179179941)](https://commons.wikimedia.org/wiki/File:Lotus_at_the_Open_Theater_Pond_in_Singapore_Botanical_Garders_%283179179941%29.jpg), Hari K Patibanda, CC BY 2.0

## More photos: perfume (`shops_set.py`)

- [By the waters of Carthage (1906) (14597368928)](https://commons.wikimedia.org/wiki/File:By_the_waters_of_Carthage_%281906%29_%2814597368928%29.jpg), Internet Archive Book Images, no known copyright restrictions (Flickr Commons)

## More photos: HDB playground (`play_set.py`)

- [HDB playground](https://commons.wikimedia.org/wiki/File:HDB_playground.JPG), Terence Ong, CC BY 2.5
- [Unnamed playground near Block 301 HDB Jurong East - 2022-05-01](https://commons.wikimedia.org/wiki/File:Unnamed_playground_near_Block_301_HDB_Jurong_East_-_2022-05-01.jpg), Wzhkevin, CC BY-SA 4.0
- [Unnamed playground near Block 305 HDB Jurong East 1 - 2022-05-01](https://commons.wikimedia.org/wiki/File:Unnamed_playground_near_Block_305_HDB_Jurong_East_1_-_2022-05-01.jpg), Wzhkevin, CC BY-SA 4.0
- [Unnamed playground near Block 305 HDB Jurong East 2 - 2022-05-01](https://commons.wikimedia.org/wiki/File:Unnamed_playground_near_Block_305_HDB_Jurong_East_2_-_2022-05-01.jpg), Wzhkevin, CC BY-SA 4.0
- [Unnamed playground near Block 307 HDB Jurong East - 2022-05-01](https://commons.wikimedia.org/wiki/File:Unnamed_playground_near_Block_307_HDB_Jurong_East_-_2022-05-01.jpg), Wzhkevin, CC BY-SA 4.0

## More photos: prata stall (`cook_set.py`)

- [Making Roti Canai](https://commons.wikimedia.org/wiki/File:Making_Roti_Canai.jpg), AssFeder, CC BY-SA 4.0
- [Roti Canai Celaru](https://commons.wikimedia.org/wiki/File:Roti_Canai_Celaru.jpg), Miss Izzah, CC BY-SA 4.0
- [Roti canai and Teh Tarik, a typical Malaysian breakfast](https://commons.wikimedia.org/wiki/File:Roti_canai_and_Teh_Tarik,_a_typical_Malaysian_breakfast.jpg), Sam Hidayat, CC BY-SA 4.0

## More photos: satay stall (`cook_set.py`)

- [Pork satay being grilled](https://commons.wikimedia.org/wiki/File:Pork_satay_being_grilled.jpg), Feureau, CC BY-SA 3.0
- [Satay and ChickenWing Grills](https://commons.wikimedia.org/wiki/File:Satay_and_ChickenWing_Grills.jpg), Dcubillas, CC BY-SA 3.0
- [Satay hawker](https://commons.wikimedia.org/wiki/File:Satay_hawker.jpg), Taken by Jeff Ooi., CC BY 2.5
- [Satay on Grill in TgAru](https://commons.wikimedia.org/wiki/File:Satay_on_Grill_in_TgAru.jpg), Dcubillas, CC BY-SA 3.0

## More photos: shawarma (`cook_set.py`)

- [Shawarma-sandwich-01](https://commons.wikimedia.org/wiki/File:Shawarma-sandwich-01.jpg), Vera Yu and David Li, CC BY 2.0
- [Shawarma 3](https://commons.wikimedia.org/wiki/File:Shawarma_3.jpg), Vis M, CC BY-SA 4.0

## More photos: spices (`shops_set.py`)

- [Colourful spices in Dubai Spice Souk 2018](https://commons.wikimedia.org/wiki/File:Colourful_spices_in_Dubai_Spice_Souk_2018.jpg), Frodlekis, CC BY-SA 4.0
- [Dubai Spice Souk 2](https://commons.wikimedia.org/wiki/File:Dubai_Spice_Souk_2.jpg), Asd akhilesh, CC BY-SA 4.0
- [Dubai Spice Souk 2018](https://commons.wikimedia.org/wiki/File:Dubai_Spice_Souk_2018.jpg), Frodlekis, CC BY-SA 4.0

## More photos: swings (`play_set.py`)

- [Playground swing 01](https://commons.wikimedia.org/wiki/File:Playground_swing_01.jpg), Kritzolina, CC BY-SA 4.0
- [Playground swing 03](https://commons.wikimedia.org/wiki/File:Playground_swing_03.jpg), Kritzolina, CC BY-SA 4.0

## More photos: tannour bakery (`cook_set.py`)

- [A Tandoor also known as tannour is a cylindrical clay or metal oven used in cook](https://commons.wikimedia.org/wiki/File:A_Tandoor_also_known_as_tannour_is_a_cylindrical_clay_or_metal_oven_used_in_cooking_and_baking_in_Pakistan_and_other_Asian_countries.jpg), Tahsin Shah, CC BY-SA 4.0
- [A recreation of a tandoor oven for making bread (37092480082)](https://commons.wikimedia.org/wiki/File:A_recreation_of_a_tandoor_oven_for_making_bread_%2837092480082%29.jpg), shankar s. from Dubai, united arab emirates, CC BY 2.0
- [Az Tandoor e-citizen](https://commons.wikimedia.org/wiki/File:Az_Tandoor_e-citizen.jpg), Moonsun1981, CC BY-SA 3.0

## More photos: cloth (`shops_set.py`)

- [Bag containing fabric samples](https://commons.wikimedia.org/wiki/File:Bag_containing_fabric_samples.jpg), not stated, CC BY 4.0

## More photos: toys (`shops_set.py`)

- [Ludiloj por knaboj en vendejo Kari Kids](https://commons.wikimedia.org/wiki/File:Ludiloj_por_knaboj_en_vendejo_Kari_Kids.jpg), RG72, CC0

## Shophouse fronts, five-foot way (`street_set.py`)

- [1 Ann Siang Hill, Singapore - 199805](https://commons.wikimedia.org/wiki/File:1_Ann_Siang_Hill,_Singapore_-_199805.jpg), Botaurus, Public domain
- [BlueHeaven002](https://commons.wikimedia.org/wiki/File:BlueHeaven002.jpg), Groyn88 at Wikipedia, CC BY-SA 3.0
- [Edificio en Jalan Besar, 115, Singapur, 2023-08-17, DD 10](https://commons.wikimedia.org/wiki/File:Edificio_en_Jalan_Besar,_115,_Singapur,_2023-08-17,_DD_10.jpg), Diego Delso, CC BY-SA 4.0
- [Katebranch - 22](https://commons.wikimedia.org/wiki/File:Katebranch_-_22.jpg), Kate Branch, CC BY-SA 4.0
- [Lorong Telok 2](https://commons.wikimedia.org/wiki/File:Lorong_Telok_2.JPG), Terence Ong, CC BY 2.5
- [OsoRestaurant002](https://commons.wikimedia.org/wiki/File:OsoRestaurant002.JPG), Groyn88 (talk · contribs · uploads), CC BY-SA 3.0

## Souq shops and roof (`hijaz_set.py`)

- [Water containers in Jeddah souk](https://commons.wikimedia.org/wiki/File:Water_containers_in_Jeddah_souk.jpg), Arbitrarily0, CC BY-SA 3.0

## Street furniture (`street_set.py`)

- [2013-08-03 Kampong Glam 05](https://commons.wikimedia.org/wiki/File:2013-08-03_Kampong_Glam_05.jpg), Gareth Wyn Jones, CC BY-SA 4.0
- [Bussorah Mall 2, Dec 05](https://commons.wikimedia.org/wiki/File:Bussorah_Mall_2,_Dec_05.JPG), User:Sengkang, copyrighted, free use for any purpose (the uploader's licence on Commons)
- [Kampong Glam shophouses](https://commons.wikimedia.org/wiki/File:Kampong_Glam_shophouses.JPG), Terence Ong., CC BY 2.5
- [Restoran Derwish Turkish, Bussorah Street - Singapura (13 Julai '24)](https://commons.wikimedia.org/wiki/File:Restoran_Derwish_Turkish,_Bussorah_Street_-_Singapura_%2813_Julai_%2724%29.jpg), Firzafp, CC BY 4.0
- [Singapore Bussorah Street 05](https://commons.wikimedia.org/wiki/File:Singapore_Bussorah_Street_05.jpg), Zairon, CC BY-SA 4.0
- [Singapore Bussorah Street 12](https://commons.wikimedia.org/wiki/File:Singapore_Bussorah_Street_12.jpg), Zairon, CC BY-SA 4.0

## Tents of Mina (`madinah_set.py`)

- [Arriving in Mina quickly, mid-morning on Wednesday - Flickr - Al Jazeera English](https://commons.wikimedia.org/wiki/File:Arriving_in_Mina_quickly,_mid-morning_on_Wednesday_-_Flickr_-_Al_Jazeera_English.jpg), Omar Chatriwala of Al Jazeera English, CC BY-SA 2.0
- [Mina's tents](https://commons.wikimedia.org/wiki/File:Mina%27s_tents.JPG), Arisdp, CC BY-SA 3.0
- [Mina's tents - Flickr - Al Jazeera English](https://commons.wikimedia.org/wiki/File:Mina%27s_tents_-_Flickr_-_Al_Jazeera_English.jpg), Omar Chatriwala of Al Jazeera English, CC BY-SA 2.0
- [The Hajj kicks into full gear - Flickr - Al Jazeera English (6)](https://commons.wikimedia.org/wiki/File:The_Hajj_kicks_into_full_gear_-_Flickr_-_Al_Jazeera_English_%286%29.jpg), Fadi El Binni of Al Jazeera English, CC BY-SA 2.0

## Ticket machines and passenger service centre (`mrt_set.py`)

- [General ticketing machine at Dhoby Ghaut MRT Station, Singapore - 20051231](https://commons.wikimedia.org/wiki/File:General_ticketing_machine_at_Dhoby_Ghaut_MRT_Station,_Singapore_-_20051231.jpg), Terence (Terence Ong)., CC BY-SA 2.5
- [TE7 Bright Hill MRT Ticketing Machines](https://commons.wikimedia.org/wiki/File:TE7_Bright_Hill_MRT_Ticketing_Machines.jpg), ZKang123, CC BY-SA 4.0
- [General ticketing machines at Dhoby Ghaut MRT Station, Singapore - 20051231](https://commons.wikimedia.org/wiki/File:General_ticketing_machines_at_Dhoby_Ghaut_MRT_Station,_Singapore_-_20051231.jpg), Terence (Terence Ong)., CC BY-SA 3.0
- [Card recharge machine at Singapore MRT station](https://commons.wikimedia.org/wiki/File:Card_recharge_machine_at_Singapore_MRT_station.jpg), Maksym Kozlenko, CC BY-SA 4.0
- [NS5 Yew Tee ticketing social distrancing](https://commons.wikimedia.org/wiki/File:NS5_Yew_Tee_ticketing_social_distrancing.jpg), zhenkang, CC BY-SA 4.0

## Trees and planting (`green_set.py`)

- [Another Rain Tree Faber Estate, Singapore](https://commons.wikimedia.org/wiki/File:Another_Rain_Tree_Faber_Estate,_Singapore.jpg), Red Eyes Black Dragon 92, CC BY-SA 4.0
- [Ferns Rain Tree Bukit Timah Singapore Feb23 D72 25191](https://commons.wikimedia.org/wiki/File:Ferns_Rain_Tree_Bukit_Timah_Singapore_Feb23_D72_25191.jpg), This Photo was taken by Timothy A. Gonsalves. Feel, CC BY-SA 4.0

## Umbrella tables; the great umbrellas of Madinah (`madinah_set.py`)

- [Masjid e Nabawi Courtyard Umbrellas](https://commons.wikimedia.org/wiki/File:Masjid_e_Nabawi_Courtyard_Umbrellas.jpg), King Eliot, CC BY-SA 4.0
- [Medina Haram Piazza](https://commons.wikimedia.org/wiki/File:Medina_Haram_Piazza.jpg), GLady, CC0
- [Medina umbrella](https://commons.wikimedia.org/wiki/File:Medina_umbrella.jpg), Yousefmadari at Malayalam Wikipedia, Public domain
- [Umbrellas at Prophet's Mosque in Medina](https://commons.wikimedia.org/wiki/File:Umbrellas_at_Prophet%27s_Mosque_in_Medina.jpg), Ahmed Sadoon, CC BY 2.0
