/* Icônes dessinées pour 20 Balles (grille 24×24) : en SVG dans la page, ou sur un canvas.
   Les textes du jeu peuvent contenir des émojis : ils sont remplacés ici par ces icônes à l'affichage.
   Une icône inconnue pour une rangée devient un point ; dans une phrase, elle disparaît. */
'use strict';
G.icons=(()=>{
/* cercle en tracé, pour que tout passe par Path2D */
const c=(x,y,r)=>`M${x-r} ${y}a${r} ${r} 0 1 0 ${2*r} 0a${r} ${r} 0 1 0 ${-2*r} 0z`;
/* boîte arrondie */
const b=(x,y,w,h,r)=>`M${x+r} ${y}h${w-2*r}a${r} ${r} 0 0 1 ${r} ${r}v${h-2*r}a${r} ${r} 0 0 1 ${-r} ${r}h${2*r-w}a${r} ${r} 0 0 1 ${-r} ${-r}v${2*r-h}a${r} ${r} 0 0 1 ${r} ${-r}z`;
/* préfixe « * » : forme pleine */
const D={
 book:'M12 6.5C10 5 7 4.5 3.5 5v13.500c3.5-.5 6.5 0 8.500 1.5 2-1.500 5-2 8.5-1.500V5C17 4.500 14 5 12 6.500zM12 6.500V20',
 city:'M3 21h18M5 21V9l6-3v15M11 21V3l8 4v14M7.5 12h1M7.5 16h1M14 9h2M14 13h2M14 17h2',
 people:c(9,8,3.2)+'M2.8 20c.4-3.8 2.9-6 6.2-6s5.8 2.2 6.2 6'+'M16 5.200a3.200 3.200 0 0 1 0 5.800M18 14.500c1.900.8 3 2.700 3.200 5.500',
 person:c(12,7.5,3.5)+'M5 21c.5-4.500 3.300-7 7-7s6.500 2.500 7 7',
 gear:'M10.3 2.800h3.400l.5 2.500 1.700.7 2.100-1.400 2.400 2.400L19 9.100l.7 1.700 2.500.5v3.400l-2.500.5-.7 1.700 1.400 2.100-2.400 2.400-2.100-1.400-1.700.7-.5 2.500h-3.400l-.5-2.500-1.700-.7L6 21.400 3.600 19 5 16.900l-.7-1.700-2.500-.5v-3.400l2.500-.5L5 9.100 3.6 7 6 4.600 8.100 6l1.700-.7z'+c(12,13,3.2),
 info:c(12,12,9)+'M12 11v5.500M12 7.500v.1',
 lock:b(4.5,10.5,15,10.5,2.5)+'M8 10.500V7.500a4 4 0 0 1 8 0v3M12 14.500v3',
 play:'*M7 4.5v15l13-7.500z',
 pause:'*'+b(6,4.5,4,15,1.2)+b(14,4.5,4,15,1.2),
 phone:b(6,2.5,12,19,2.8)+'M10.5 18.500h3',
 target:c(12,12,9)+c(12,12,5)+c(12,12,1),
 chat:'M4 5h16v11H11l-5 4v-4H4zM8 9h8M8 12h5',
 case:b(3,8,18,12,2)+'M8.5 8V5.500h7V8M3 13h18',
 map:'M9 4L3 6.500v13.500l6-2.500 6 2.500 6-2.500V4l-6 2.500zM9 4v13.500M15 6.500V20',
 bank:'M3 9.500L12 4l9 5.500zM5.5 10v8M9.800 10v8M14.200 10v8M18.500 10v8M3 20.500h18',
 house:'M3 11.500L12 4l9 7.500M5.500 10v10h13V10M10 20v-5.500h4V20',
 car:'M3 16.500v-4.500l2.200-5h13.600l2.200 5v4.500H3zM3 12h18M6 16.500v2.500M18 16.500v2.500M6.500 14.300h1.500M16 14.300h1.500',
 moto:c(5,16,3.5)+c(19,16,3.5)+'M5 16l4-5h6l4 5M9 11l3 5h3l3-8h-3',
 scooter:c(6,17.5,2.5)+c(18,17.5,2.5)+'M8.500 17.500h7c0-3.500 1.500-5 4-5.500M17.500 12L15.500 4.500H13M4 14c.5-3 2.500-4 5-4h2l1 7.500',
 boat:'M3 16l1.500 4h15L21 16zM12 3v10M12 4l6 8h-6M10 7l-4 6h4',
 siren:'M6 18v-5a6 6 0 0 1 12 0v5M4 18h16v3H4zM12 3v1.500M4.500 6l1.200 1.200M19.500 6l-1.200 1.200M9.500 13a2.500 2.500 0 0 1 2.500-2.500',
 badge:'M12 3l8 3v5.500c0 5-3.500 8-8 9.500-4.500-1.500-8-4.500-8-9.500V6zM12 8l1.200 2.600 2.800.3-2.1 1.900.6 2.8-2.5-1.400-2.5 1.4.6-2.8-2.1-1.9 2.8-.3z',
 smile:c(12,12,9)+'M8 14c1 1.600 2.400 2.400 4 2.400s3-.8 4-2.4M9 9.500v.1M15 9.500v.1',
 fist:'M5 10h11a3 3 0 0 1 3 3v2a5 5 0 0 1-5 5h-4a5 5 0 0 1-5-5zM5 10V8a2 2 0 0 1 4 0v2M9 10V6.500a2 2 0 0 1 4 0V10M13 10V7.500a2 2 0 0 1 4 0V10M5 14h7a2 2 0 0 1 0 4',
 bat:'M4 20l2 1.500L19.500 9c1.500-1.500 2-4 .5-5.500S16 3 15 4.500L4.500 18.500zM3 18.500L6.500 22',
 bolt:'*M13.500 2L4.500 13.500h6L9 22l10-12.500h-6z',
 pistol:'M3 6h18v5h-8l-1 2H9.500L8 20H4l1.500-9H3zM12 13c2 0 3-.5 3-2',
 blast:'M12 2.500l2 5.500 5-3-1.5 5.500 5 1.500-5 2.500 2.500 5-5.500-1.500-1 5.500-2.500-5-4.500 3.500 1-5.500-5.500-.5 4.5-3.500-3.500-4.500 5.500 1z',
 jump:'M12 16V4M6.500 9.500L12 4l5.500 5.500M5 20.500h14',
 shield:'M12 3l8 3v5.500c0 5-3.500 8-8 9.500-4.500-1.500-8-4.500-8-9.500V6z',
 horn:'M3 10v4h4l9 5V5l-9 5zM19 9a4.500 4.500 0 0 1 0 6M7.500 14l1.5 6h3',
 door:'M14 3H5v18h9M14 3v4M14 17v4M10 12h11M17 8l4 4-4 4',
 up:'M5 15l7-7 7 7',down:'M5 9l7 7 7-7',left:'M15 5l-7 7 7 7',right:'M9 5l7 7-7 7',
 arrow:'M4 12h16M13 5l7 7-7 7',back:'M20 12H4M11 5l-7 7 7 7',
 gas:'M5 12l7-7 7 7M5 19l7-7 7 7',
 brake:'M5 5l7 7 7-7M5 12l7 7 7-7',
 eye:'M2 12s3.5-6.500 10-6.500S22 12 22 12s-3.500 6.500-10 6.500S2 12 2 12z'+c(12,12,3),
 alert:'M12 3.500L22 20.500H2zM12 9.500v5M12 17.500v.1',
 search:c(10.5,10.5,6.5)+'M15.500 15.500L21 21',
 sun:c(12,12,4)+'M12 2v2.500M12 19.500V22M2 12h2.500M19.500 12H22M5 5l1.800 1.800M17.200 17.200L19 19M19 5l-1.800 1.800M6.800 17.200L5 19',
 moon:'M20 14.500A8.500 8.500 0 0 1 9.500 4a8.500 8.500 0 1 0 10.500 10.500z',
 cloud:'M7 19h10.500a4 4 0 0 0 .5-8 6 6 0 0 0-11.500-1.300A4.700 4.700 0 0 0 7 19z',
 rain:'M7 15h10.500a4 4 0 0 0 .5-8 6 6 0 0 0-11.500-1.300A4.700 4.700 0 0 0 7 15zM8 18l-1 3M13 18l-1 3M18 18l-1 3',
 fog:'M4 7h13M7 11h14M3 15h13M8 19h12',
 star:'*M12 2.500l2.900 6 6.600.9-4.800 4.600 1.200 6.500-5.9-3.200-5.900 3.200 1.200-6.500L2.500 9.400l6.600-.9z',
 starLine:'M12 3.500l2.700 5.600 6 .8-4.400 4.200 1.100 6-5.400-2.900-5.4 2.9 1.1-6-4.4-4.2 6-.8z',
 heart:'*M12 21S3 15.500 3 9a4.800 4.800 0 0 1 9-2.500A4.800 4.800 0 0 1 21 9c0 6.500-9 12-9 12z',
 coin:c(12,12,9)+'M14.500 8.500a4 4 0 1 0 0 7M7.500 11h5M7.500 13.500h5',
 cash:b(2.5,6,19,12,1.5)+c(12,12,2.6)+'M5.500 9v.1M18.500 15v.1',
 check:'M4.500 12.500l5 5 10-11',
 close:'M6 6l12 12M18 6L6 18',
 plus:'M12 5v14M5 12h14',
 key:c(8,15,4.5)+'M11.200 11.800L20 3M16 7l3 3M13.500 9.500l2 2',
 link:'M10 14a4.500 4.500 0 0 0 6.400 0l3-3A4.500 4.500 0 0 0 13 4.600l-1.2 1.200M14 10a4.500 4.500 0 0 0-6.400 0l-3 3A4.500 4.500 0 0 0 11 19.400l1.200-1.2',
 copy:b(8,8,12,12,2)+'M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3',
 share:c(6,12,2.8)+c(17.5,5.5,2.8)+c(17.5,18.5,2.8)+'M8.500 10.600L15 6.900M8.500 13.400L15 17.100',
 flag:'M5 21V3M5 4h13l-3 4.500 3 4.500H5',
 food:'M4 10a8 6.500 0 0 1 16 0zM3 13.500h18M4 17h16c0 2-1.500 3-3.500 3h-9C5.500 20 4 19 4 17z',
 drink:'M6 4h12l-1.5 16.500h-9zM6.500 9h11M13 4l1-2h3',
 pizza:'M12 21L3 6c5-3.500 13-3.500 18 0zM4.500 8.500c4.500-3 10.500-3 15 0'+c(10,11,1.2)+c(14,13,1.2),
 box:'M3 7.500l9-4.500 9 4.500v9L12 21l-9-4.500zM3 7.500l9 4.500 9-4.500M12 12v9M7.500 5.200l9 4.600',
 camera:'M3 8h4l2-3h6l2 3h4v12H3z'+c(12,13.5,3.8),
 shades:'M2 9h20M4 9v3a3.5 3.500 0 0 0 7 0V9M13 9v3a3.500 3.500 0 0 0 7 0V9',
 scissors:c(6,6,2.8)+c(6,18,2.8)+'M8.200 7.800L20 18M8.200 16.200L20 6',
 sofa:'M5 11V7a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v4M3 11h3v3h12v-3h3v7H3zM6 18v2M18 18v2',
 mirror:c(12,9,6.5)+'M12 15.500V21M8 21h8M9.500 7.500c.5-1 1.5-1.700 2.5-1.8',
 medic:b(3,3,18,18,4)+'M12 7.500v9M7.500 12h9',
 folder:'M3 6h6l2 2.500h10V19H3z',
 build:'M3 21h18M6 21V9h12v12M9 9V4h6v5M9.500 13h1M13.500 13h1M9.500 17h1M13.500 17h1',
 shop:'M4 9l1.5-5h13L20 9a2.700 2.700 0 0 1-5.300 0 2.700 2.700 0 0 1-5.400 0A2.700 2.700 0 0 1 4 9zM5 12v9h14v-9M10 21v-5h4v5',
 ball:c(12,12,9)+'M3 12h18M12 3v18M5.500 5.700c3 3 3 9.500 0 12.600M18.500 5.700c-3 3-3 9.500 0 12.600',
 dart:'M14 10L4 20M14 10V5l3-3 1 4 4 1-3 3zM4 20l1-4M4 20l4-1',
 kart:'M5 3v18M5 4h15v10H5M10 4v10M15 4v10M5 9h15',
 trophy:'M7 4h10v5a5 5 0 0 1-10 0zM7 5.500H4c0 3.500 1.5 5 3.500 5M17 5.500h3c0 3.500-1.500 5-3.500 5M12 14v4M8 21h8M9.500 18h5',
 pin:'M12 22s7-6.5 7-12a7 7 0 0 0-14 0c0 5.500 7 12 7 12z'+c(12,10,2.6),
 bus:b(4,3,16,15,3)+'M4 12h16M12 3v9M7 18v2.500M17 18v2.500M7.500 15h.1M16.500 15h.1',
 sunset:'M3 18h18M6 21h12M7 18a5 5 0 0 1 10 0M12 4v5M9 7l3 3 3-3M3.500 12.500l2 1M20.500 12.500l-2 1',
 hand:'M8 13V5.500a1.500 1.500 0 0 1 3 0V11V4a1.500 1.500 0 0 1 3 0v7V5a1.500 1.500 0 0 1 3 0v8V9a1.500 1.500 0 0 1 3 0v6c0 4-3 7-7 7-3.500 0-5-1.500-6.500-4L4 14.500a1.700 1.700 0 0 1 2.800-1.800z',
 shake:'M2 8l4-2 5 2-3 3c1.500 1.500 3.5 0 4.500-1l5.500 5-2 2M2 15l4 1 5 4 2-1.500M22 8l-4-2-6 2M22 15l-4 .5',
 bang:c(12,12,9)+'M12 7v6M12 16.500v.1',
 question:c(12,12,9)+'M9.500 9.200a2.600 2.600 0 1 1 3.700 2.400c-.9.5-1.2 1-1.2 2M12 16.800v.1',
 ladder:'M7 2v20M17 2v20M7 6h10M7 11h10M7 16h10',
 chicken:'M15 4c-2 0-3 1.500-3 3.500V10C9 9 6 8 4 5c-1.500 6 1 13 8 13 4.500 0 6.500-3 6.500-7V7l3-1-3-1c-.5-.7-2-1-3.500-1zM10 18v3M14 17.500V21M15.500 7v.1',
 gem:'M6 4h12l4 5.500L12 21 2 9.500zM2 9.500h20M9 4L7.500 9.500 12 21l4.500-11.500L15 4',
 tower:'M12 2v4M8 22l2-16h4l2 16M9 12h6M8.500 17h7M5 22h14',
 gamepad:'M7 7h10a5 5 0 0 1 5 5v2a3.500 3.500 0 0 1-6.300 2H8.300A3.500 3.500 0 0 1 2 14v-2a5 5 0 0 1 5-5zM7 10v4M5 12h4M15.500 11v.1M18 13v.1',
 keyboard:b(2,6,20,12,2)+'M6 10h.1M10 10h.1M14 10h.1M18 10h.1M7 14h10',
 mouse:b(6,2.5,12,19,6)+'M12 2.500V9',
 expand:'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5',
 save:'M4 4h13l3 3v13H4zM8 4v5h7V4M7 20v-6h10v6',
 upload:'M12 16V4M7 9l5-5 5 5M4 17v3h16v-3',
 download:'M12 4v12M7 11l5 5 5-5M4 17v3h16v-3',
 refresh:'M20 11a8 8 0 0 0-14.500-3.5L3 10M3 4v6h6M4 13a8 8 0 0 0 14.500 3.500L21 14M21 20v-6h-6',
 bell:'M6 17V11a6 6 0 0 1 12 0v6l2 2H4zM10 21h4',
 calendar:b(3,5,18,16,2)+'M3 10h18M8 3v4M16 3v4',
 chartDown:'M3 4v16h18M7 8l4 5 3-3 6 7M20 13v4h-4',
 pinNote:'M9 3h6l-1 7 4 3H6l4-3zM12 13v8',
 flask:'M9 3h6M10 3v6L4.500 19a1.500 1.500 0 0 0 1.300 2h12.400a1.500 1.500 0 0 0 1.300-2L14 9V3M7.500 14h9',
 leaf:'M5 19C3 10 9 4 21 4c0 10-6 17-14 15M4 21c3-6 7-9 11-11',
 wrench:'M15 4a5 5 0 0 0-5 6.500L3.500 17a2.100 2.100 0 0 0 3 3l6.500-6.500A5 5 0 0 0 19.500 7L16 10.500 13.500 8 17 4.500A5 5 0 0 0 15 4z',
 broom:'M14 3l-4 9M7 11l8 3.500-2 7c-3-.5-6.500-2-9-4z',
 swim:c(16,6,2.2)+'M5 13l5-5 3.500 3.5 3 1M2 17c2 0 2 1.500 4 1.500s2-1.500 4-1.500 2 1.500 4 1.500 2-1.500 4-1.500 2 1.500 4 1.500',
 dove:'M3 13c4 0 6-2 7-5l2 3c3 0 5-1 6-4l3 1-2 2c0 6-4 9-9 9H5l4-3c-3 0-5-1-6-3z',
 sleep:'M4 8h7l-7 8h7M14 4h6l-6 6h6',
 sparkle:'M12 3l2 7 7 2-7 2-2 7-2-7-7-2 7-2z',
 drop:'M12 3s7 7.500 7 12a7 7 0 0 1-14 0c0-4.500 7-12 7-12z',
 cone:'M10 3h4l4 16H6zM3 21h18M8.500 9h7M7.500 14h9',
 run:c(15,4.5,2)+'M13 8l-4 2-1 4M13 8l1.5 5 4 2M12 13l-1 4-5 3M14 13l1 4v4',
 music:c(7,18,2.5)+c(17,16,2.5)+'M9.500 18V6l10-2v12',
 egg:'M12 3C8 3 5 9 5 14a7 7 0 0 0 14 0c0-5-3-11-7-11zM9.500 13c0-2 .8-4 1.800-5',
 swirl:'M12 12a2 2 0 1 1 2 2c-3 0-5-2.500-5-4.500a5 5 0 0 1 5-4.500c4 0 7 3 7 7a8 8 0 0 1-8 8c-5 0-9-4-9-9',
 shelf:'M4 3v18M20 3v18M4 9h16M4 16h16M7 9V5.500h3V9M14 16v-4h3v4',
 bulb:'M9 18h6M10 21h4M12 3a6 6 0 0 0-3.500 11c.7.7 1 1.500 1 2h5c0-.5.3-1.300 1-2A6 6 0 0 0 12 3z',
 fan:c(12,12,2)+'M12 10c-1-4 0-7 2-7s3 4-.5 7.500M14 12c4-1 7 0 7 2s-4 3-7.500-.5M12 14c1 4 0 7-2 7s-3-4 .5-7.500M10 12c-4 1-7 0-7-2s4-3 7.500.5',
 cactus:'M10 21V6a2 2 0 0 1 4 0v15M10 14H7.500A2.500 2.500 0 0 1 5 11.500V9M14 12h2.500A2.500 2.500 0 0 0 19 9.500V8M7 21h10',
 gift:'M4 11h16v10H4zM3 7h18v4H3zM12 7v14M12 7c-2 0-5-.5-5-2.500S10 2.500 12 7c2-4.500 5-4.500 5-2.500S14 7 12 7z',
 clock:c(12,12,9)+'M12 7v5l3.500 2',
 dot:c(12,12,4)
};

/* émoji (sans les sélecteurs de variante) → icône */
const EMO={'👊':'fist','🏏':'bat','⚡':'bolt','🔫':'pistol','💥':'blast','👁':'eye','🚨':'siren','★':'star','☆':'starLine','⭐':'star','🚧':'cone','🔍':'search','😎':'smile','💦':'drop','💨':'run','🛡':'shield','👥':'people',
'◀':'left','▶':'right','▲':'gas','▼':'brake','⤒':'jump','📱':'phone','💾':'save','📂':'folder','🎮':'gamepad','👋':'hand','🚩':'flag','✅':'check','✓':'check','➕':'plus','🔑':'key','🧍':'person','🎯':'target','🥛':'drink','☕':'drink',
'📦':'box','💇':'scissors','🏮':'sparkle','🚕':'car','🍕':'pizza','🕶':'shades','🚘':'car','📸':'camera','🏅':'trophy','🦂':'alert','🐔':'chicken','⚠':'alert','😤':'alert','🚪':'door','⛵':'boat','🚗':'car','🛵':'scooter','🪜':'ladder',
'❗':'bang','❓':'question','💬':'chat','🤫':'flask','🤝':'shake','💶':'cash','👀':'eye','🏆':'trophy','⬜':'starLine','🪙':'coin','🕊':'dove','🏦':'bank','😴':'sleep','🏠':'house','💼':'case','🔒':'lock','🏍':'moto','🚚':'box',
'🥪':'food','🥙':'food','🍔':'food','🦺':'shield','🛋':'sofa','🪞':'mirror','💊':'medic','📁':'folder','🏗':'build','🏪':'shop','🛒':'shop','🏀':'ball','🏎':'kart','🗺':'map','🏘':'house','🕺':'smile','⚙':'gear','💃':'music','🙌':'hand','🧘':'person','💪':'fist','📖':'book',
'📅':'calendar','📉':'chartDown','📍':'pin','🚓':'siren','🌙':'moon','☀':'sun','☁':'cloud','🌧':'rain','🌫':'fog','🏊':'swim','🕴':'person','💎':'gem','🏛':'bank','🕹':'gamepad','🪩':'music','🏥':'medic','🏭':'build','🚌':'bus','🌄':'sunset',
'🧪':'flask','⚗':'flask','🌿':'leaf','🌱':'leaf','🍃':'leaf','🔧':'wrench','🛠':'wrench','🧹':'broom','💰':'cash','💵':'cash','🎒':'case','📊':'chartDown','📈':'chartDown','🔔':'bell','📌':'pinNote','✨':'sparkle','🎵':'music','🚶':'run','🏃':'run','🔥':'blast','❤':'heart',
'🥚':'egg','🌀':'swirl','🗄':'shelf','💡':'bulb','🌪':'fan','🌬':'fan','🌵':'cactus','🧺':'cash','🏚':'house','📋':'folder','📇':'folder','📥':'download','✔':'check','🏁':'kart','⌛':'clock','⏳':'clock','⟳':'refresh','⬆':'up',
'🌶':'leaf','🍬':'sparkle','🍯':'drop','🧂':'drop','🎉':'sparkle','🐙':'drop','🎁':'gift','🔮':'gem','👑':'trophy','🚀':'sparkle','🛍':'shop','🩺':'medic','💛':'heart'};

const esc=s=>String(s).replace(/[&<>"]/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[m]));
const RE=/(?![©®™])(?:\p{Extended_Pictographic}|[★☆▶◀▲▼⤒✓⬜⟳])(?:\uFE0F|\p{Emoji_Modifier}|\u200D\p{Extended_Pictographic}\uFE0F?)*/gu;
const base=e=>String.fromCodePoint(e.codePointAt(0));
const nameOf=s=>{if(!s)return null;if(D[s])return s;RE.lastIndex=0;const m=RE.exec(s);return m?EMO[base(m[0])]||'dot':null;};

function svg(name,cls){const d=D[name]||D.dot,fill=d[0]==='*';return`<svg class="ic${fill?' plein':''}${cls?' '+cls:''}" viewBox="0 0 24 24" aria-hidden="true"><path d="${fill?d.slice(1):d}"/></svg>`;}
/* icône à partir d'un nom ou d'un émoji */
const of=(s,cls)=>svg(nameOf(s)||'dot',cls);
/* l'émoji reste dans le texte, mais caché : le contenu lisible par le code (textContent) ne change pas */
const rempl=e=>{const n=EMO[base(e)];return`<x-emo>${e}</x-emo>`+(n?svg(n,'mot'):'');};
/* phrase : texte échappé, émojis connus remplacés par leur icône, les autres masqués */
function rich(text){return esc(text).replace(RE,rempl).replace(/^\s+|\s+$/g,'');}
/* pour les écrans écrits ailleurs : remplace les émojis déjà présents dans la page */
function convert(root){if(!root)return;const w=document.createTreeWalker(root,NodeFilter.SHOW_TEXT),liste=[];let n;while((n=w.nextNode())){RE.lastIndex=0;if(RE.test(n.nodeValue)&&!n.parentNode.closest('x-emo,textarea,svg'))liste.push(n);}
 for(const t of liste){const x=document.createElement('template');x.innerHTML=esc(t.nodeValue).replace(RE,rempl);t.replaceWith(x.content);}}
const strip=text=>String(text).replace(RE,'').replace(/\s{2,}/g,' ').trim();
/* sur un canvas : centrée en (x, y), taille s */
const cache={};
function draw(g,name,x,y,s,color,width){const n=nameOf(name)||'dot';let p=cache[n];const d=D[n]||D.dot,fill=d[0]==='*';if(!p)p=cache[n]=new Path2D(fill?d.slice(1):d);
 g.save();g.translate(x-s/2,y-s/2);g.scale(s/24,s/24);g.lineCap='round';g.lineJoin='round';if(fill){g.fillStyle=color;g.fill(p);}else{g.strokeStyle=color;g.lineWidth=width||2.2;g.stroke(p);}g.restore();}
/* met une icône dans chaque élément marqué data-ic (les enfants existants sont gardés après) */
function hydrate(root){(root||document).querySelectorAll('[data-ic]').forEach(e=>{e.insertAdjacentHTML('afterbegin',svg(e.dataset.ic));e.removeAttribute('data-ic');});}
return{svg,of,rich,convert,strip,draw,hydrate,nameOf,has:n=>!!D[n]};
})();
