/* Preklady úvodnej stránky. Slovenčina je priamo v index.html, ostatné jazyky sú tu.
   Samostatný súbor zámerne: CSP povoľuje script-src 'self', netreba meniť .htaccess. */
(function(){
'use strict';
var T={
en:{title:"UltraSeek – hidden objects and words in 5 languages",desc:"UltraSeek is an educational hidden-object game for the whole family. Find hidden things, learn words in 5 languages and collect pets. Free and ad-free.",
nav:"Main navigation",art:"Game preview: farm, seaside holiday, level map, Mimi the pet and the word shell",
n1:"News",n2:"Themes",n3:"Pets",n4:"For parents",play:"Play",playfree:"Play for free",playus:"Play UltraSeek",whatsnew:"What's new",
pill:"Educational game for the whole family",h1a:"Discover the world.",h1b:"Learn by playing!",
intro:"Find hidden objects, collect stars and unlock pets. Every find is a new word in five languages.",
k1:"No ads",k2:"No sign-up",k3:"PC · phone · tablet",shell:"Shell",shellx:"mušľa · Muschel · concha",
s1:"themes + challenge",s2:"levels with challenge",s3:"words",s4:"languages",s5:"pets",
ae:"New ways to learn",ah:"More than just searching",al:"The new dictionary, pronunciation practice and learning overview are already in the game.",
"new":"NEW",c1t:"My dictionary",d200:"200 words",w1:"Apple",w3:"Crab",c1:"Discovered words in one clear dictionary. Pick a theme and return to what you already know.",
pr:"Pronunciation",c2t:"Listen and practise",c2:"Listen and practise 5 languages with two voices. Choose the bubble languages in the settings.",
rp:"Learning overview",r1:"Discovered words",r2:"Learning time",r3:"Accuracy",r4:"Sample data",c3t:"Parent overview",c3:"Discovered words, learning time, practice accuracy and words to review. Data stays on the device.",
te:"Choose your adventure",th:"10 colourful worlds",tl:"20 words and 10 levels in every theme. Get 3 stars in the final level to win a pet.",lv:"10 levels",
th0:"Christmas",th1:"Halloween",th2:"Seaside holiday",th3:"Animals and farm",th4:"School",th5:"Home",th6:"Garden and park",th7:"Food and drinks",th8:"City and transport",th9:"Sport and exercise",
gt:"Grand challenge",g:"10 bonus levels · up to 60 objects · 3 secret pets",
pe:"Play, collect and unlock",ph:"Your loyal pets",pl:"10 themed friends and 3 secret rewards. Dress them up and see them in My room.",
earn:"Earn stars, coins and magnifiers · accessories in the shop cost only in-game coins",
se:"Play anywhere",sh:"Simple and safe",b1t:"In the browser",b1:"Phone, tablet and computer. No installation.",b2t:"Offline too",b2:"Play saved and prepared themes without the internet.",
b3t:"Privacy",b3:"No ads, account, payments or chat. Progress is stored locally.",b4t:"Profile backup",b4:"Export your progress and import it on another device.",
eh:"Ready to discover your first word?",e:"Play for free, learn at your own pace and discover all 13 pets.",privacy:"Privacy policy",made:"Original artwork and music"},
de:{title:"UltraSeek – Suchbilder und Vokabeln in 5 Sprachen",desc:"UltraSeek ist ein lehrreiches Suchspiel für die ganze Familie. Finde versteckte Dinge, lerne Wörter in 5 Sprachen und sammle Haustiere. Kostenlos und ohne Werbung.",
nav:"Hauptnavigation",art:"Spielvorschau: Bauernhof, Urlaub am Meer, Levelkarte, Haustier Mimi und das Wort Muschel",
n1:"Neues",n2:"Themen",n3:"Haustiere",n4:"Für Eltern",play:"Spielen",playfree:"Gratis spielen",playus:"UltraSeek spielen",whatsnew:"Was ist neu",
pill:"Lernspiel für die ganze Familie",h1a:"Entdecke die Welt.",h1b:"Lerne spielend!",
intro:"Finde versteckte Dinge, sammle Sterne und schalte Haustiere frei. Jeder Fund ist ein neues Wort in fünf Sprachen.",
k1:"Ohne Werbung",k2:"Ohne Anmeldung",k3:"PC · Handy · Tablet",shell:"Muschel",shellx:"mušľa · shell · concha",
s1:"Themen + Extra",s2:"Level mit Extra",s3:"Wörter",s4:"Sprachen",s5:"Haustiere",
ae:"Neue Lernmöglichkeiten",ah:"Mehr als nur Suchen",al:"Das neue Wörterbuch, das Aussprachetraining und die Lernübersicht sind schon im Spiel.",
"new":"NEU",c1t:"Mein Wörterbuch",d200:"200 Wörter",w1:"Apfel",w3:"Krabbe",c1:"Entdeckte Wörter in einem übersichtlichen Wörterbuch. Wähle ein Thema und wiederhole, was du kennst.",
pr:"Aussprache",c2t:"Hören und üben",c2:"Höre und übe 5 Sprachen mit zwei Stimmen. Die Sprachen der Sprechblase wählst du in den Einstellungen.",
rp:"Lernübersicht",r1:"Entdeckte Wörter",r2:"Lernzeit",r3:"Trefferquote",r4:"Beispieldaten",c3t:"Elternübersicht",c3:"Entdeckte Wörter, Lernzeit, Trefferquote beim Üben und Wörter zum Wiederholen. Daten bleiben auf dem Gerät.",
te:"Wähle dein Abenteuer",th:"10 bunte Welten",tl:"20 Wörter und 10 Level in jedem Thema. Hol 3 Sterne im letzten Level und gewinne ein Haustier.",lv:"10 Level",
th0:"Weihnachten",th1:"Halloween",th2:"Urlaub am Meer",th3:"Tiere und Bauernhof",th4:"Schule",th5:"Zuhause",th6:"Garten und Park",th7:"Essen und Trinken",th8:"Stadt und Verkehr",th9:"Sport und Bewegung",
gt:"Große Herausforderung",g:"10 Bonuslevel · bis zu 60 Dinge · 3 geheime Haustiere",
pe:"Spiele, sammle, schalte frei",ph:"Deine treuen Haustiere",pl:"10 Themenfreunde und 3 geheime Belohnungen. Zieh sie an und besuche sie in deinem Zimmer.",
earn:"Verdiene Sterne, Münzen und Lupen · Zubehör im Shop kostet nur Spielmünzen",
se:"Spiele überall",sh:"Einfach und sicher",b1t:"Im Browser",b1:"Handy, Tablet und Computer. Ohne Installation.",b2t:"Auch offline",b2:"Gespeicherte und vorbereitete Themen spielst du ohne Internet.",
b3t:"Datenschutz",b3:"Ohne Werbung, Konto, Zahlungen und Chat. Der Fortschritt bleibt lokal.",b4t:"Profil sichern",b4:"Exportiere deinen Fortschritt und importiere ihn auf einem anderen Gerät.",
eh:"Bereit für dein erstes Wort?",e:"Spiele kostenlos, lerne in deinem Tempo und entdecke alle 13 Haustiere.",privacy:"Datenschutzerklärung",made:"Eigene Grafik und Musik"},
es:{title:"UltraSeek – objetos ocultos y palabras en 5 idiomas",desc:"UltraSeek es un juego educativo de objetos ocultos para toda la familia. Encuentra cosas escondidas, aprende palabras en 5 idiomas y colecciona mascotas. Gratis y sin anuncios.",
nav:"Navegación principal",art:"Vista del juego: granja, vacaciones en la playa, mapa de niveles, la mascota Mimi y la palabra concha",
n1:"Novedades",n2:"Temas",n3:"Mascotas",n4:"Para padres",play:"Jugar",playfree:"Jugar gratis",playus:"Jugar a UltraSeek",whatsnew:"Novedades",
pill:"Juego educativo para toda la familia",h1a:"Descubre el mundo.",h1b:"¡Aprende jugando!",
intro:"Encuentra objetos ocultos, reúne estrellas y desbloquea mascotas. Cada hallazgo es una palabra nueva en cinco idiomas.",
k1:"Sin anuncios",k2:"Sin registro",k3:"PC · móvil · tableta",shell:"Concha",shellx:"mušľa · shell · Muschel",
s1:"temas + desafío",s2:"niveles con desafío",s3:"palabras",s4:"idiomas",s5:"mascotas",
ae:"Nuevas formas de aprender",ah:"Mucho más que buscar",al:"El nuevo diccionario, la práctica de pronunciación y el resumen de aprendizaje ya están en el juego.",
"new":"NUEVO",c1t:"Mi diccionario",d200:"200 palabras",w1:"Manzana",w3:"Cangrejo",c1:"Las palabras descubiertas en un diccionario claro. Elige un tema y repasa lo que ya conoces.",
pr:"Pronunciación",c2t:"Escucha y practica",c2:"Escucha y practica 5 idiomas con dos voces. Elige los idiomas de la burbuja en los ajustes.",
rp:"Tu aprendizaje",r1:"Descubiertas",r2:"Tiempo",r3:"Aciertos",r4:"Datos de ejemplo",c3t:"Resumen para padres",c3:"Palabras descubiertas, tiempo, aciertos al practicar y palabras para repasar. Los datos quedan en el dispositivo.",
te:"Elige tu aventura",th:"10 mundos de colores",tl:"20 palabras y 10 niveles en cada tema. Consigue 3 estrellas en el último nivel y gana una mascota.",lv:"10 niveles",
th0:"Navidad",th1:"Halloween",th2:"Vacaciones en la playa",th3:"Animales y granja",th4:"Escuela",th5:"Hogar",th6:"Jardín y parque",th7:"Comida y bebidas",th8:"Ciudad y transporte",th9:"Deporte y movimiento",
gt:"Gran desafío",g:"10 niveles extra · hasta 60 objetos · 3 mascotas secretas",
pe:"Juega, colecciona y desbloquea",ph:"Tus fieles mascotas",pl:"10 amigos temáticos y 3 premios secretos. Vístelos y míralos en Mi cuarto.",
earn:"Gana estrellas, monedas y lupas · los accesorios de la tienda solo cuestan monedas del juego",
se:"Juega donde quieras",sh:"Sencillo y seguro",b1t:"En el navegador",b1:"Móvil, tableta y ordenador. Sin instalación.",b2t:"También sin conexión",b2:"Juega sin internet a los temas guardados y preparados.",
b3t:"Privacidad",b3:"Sin anuncios, cuenta, pagos ni chat. El progreso se guarda en tu dispositivo.",b4t:"Copia del perfil",b4:"Exporta tu progreso e impórtalo en otro dispositivo.",
eh:"¿Listo para descubrir tu primera palabra?",e:"Juega gratis, aprende a tu ritmo y descubre las 13 mascotas.",privacy:"Política de privacidad",made:"Ilustraciones y música originales"},
fr:{title:"UltraSeek – objets cachés et mots en 5 langues",desc:"UltraSeek est un jeu éducatif d'objets cachés pour toute la famille. Trouve des objets cachés, apprends des mots en 5 langues et collectionne des compagnons. Gratuit et sans publicité.",
nav:"Navigation principale",art:"Aperçu du jeu : ferme, vacances à la mer, carte des niveaux, le compagnon Mimi et le mot coquillage",
n1:"Nouveautés",n2:"Thèmes",n3:"Compagnons",n4:"Parents",play:"Jouer",playfree:"Jouer gratuitement",playus:"Jouer à UltraSeek",whatsnew:"Nouveautés",
pill:"Jeu éducatif pour toute la famille",h1a:"Découvre le monde.",h1b:"Apprends en jouant !",
intro:"Trouve des objets cachés, gagne des étoiles et débloque des compagnons. Chaque trouvaille est un nouveau mot en cinq langues.",
k1:"Sans publicité",k2:"Sans inscription",k3:"PC · mobile · tablette",shell:"Coquillage",shellx:"mušľa · shell · Muschel",
s1:"thèmes + défi",s2:"niveaux avec défi",s3:"mots",s4:"langues",s5:"compagnons",
ae:"Nouvelles façons d'apprendre",ah:"Bien plus que chercher",al:"Le nouveau dictionnaire, l'entraînement à la prononciation et le suivi de l'apprentissage sont déjà dans le jeu.",
"new":"NOUVEAU",c1t:"Mon dictionnaire",d200:"200 mots",w1:"Pomme",w3:"Crabe",c1:"Les mots découverts dans un dictionnaire clair. Choisis un thème et révise ce que tu connais déjà.",
pr:"Prononciation",c2t:"Écoute et révise",c2:"Écoute et révise 5 langues avec deux voix. Choisis les langues de la bulle dans les réglages.",
rp:"Apprentissage",r1:"Mots découverts",r2:"Temps",r3:"Réussite",r4:"Données d'exemple",c3t:"Espace parents",c3:"Mots découverts, temps, réussite des révisions et mots à revoir. Les données restent sur l'appareil.",
te:"Choisis ton aventure",th:"10 mondes colorés",tl:"20 mots et 10 niveaux par thème. Obtiens 3 étoiles au dernier niveau pour gagner un compagnon.",lv:"10 niveaux",
th0:"Noël",th1:"Halloween",th2:"Vacances à la mer",th3:"Animaux et ferme",th4:"École",th5:"Maison",th6:"Jardin et parc",th7:"Nourriture et boissons",th8:"Ville et transports",th9:"Sport et mouvement",
gt:"Grand défi",g:"10 niveaux bonus · jusqu'à 60 objets · 3 compagnons secrets",
pe:"Joue, collectionne et débloque",ph:"Tes fidèles compagnons",pl:"10 amis thématiques et 3 récompenses secrètes. Habille-les et retrouve-les dans Ma chambre.",
earn:"Gagne des étoiles, des pièces et des loupes · les accessoires de la boutique ne coûtent que des pièces du jeu",
se:"Joue partout",sh:"Simple et sûr",b1t:"Dans le navigateur",b1:"Mobile, tablette et ordinateur. Sans installation.",b2t:"Même hors ligne",b2:"Joue sans internet aux thèmes enregistrés et préparés.",
b3t:"Vie privée",b3:"Sans publicité, compte, paiement ni chat. La progression reste sur ton appareil.",b4t:"Sauvegarde du profil",b4:"Exporte ta progression et importe-la sur un autre appareil.",
eh:"Prêt à découvrir ton premier mot ?",e:"Joue gratuitement, apprends à ton rythme et découvre les 13 compagnons.",privacy:"Politique de confidentialité",made:"Illustrations et musique originales"}
};
var L=["sk","en","de","es","fr"],D=document,meta=D.querySelector('meta[name=description]');
function all(s){return Array.prototype.slice.call(D.querySelectorAll(s))}
var sk=T.sk={title:D.title,desc:meta.content},texts=all("[data-t]"),labels=all("[data-tl]"),buttons=all(".langs button"),shown="sk";
texts.forEach(function(e){sk[e.getAttribute("data-t")]=e.textContent});
labels.forEach(function(e){sk[e.getAttribute("data-tl")]=e.getAttribute("aria-label")});
function set(l,save){
  var t=T[l];D.documentElement.lang=l;D.title=t.title;meta.content=t.desc;
  texts.forEach(function(e){e.textContent=t[e.getAttribute("data-t")]});
  labels.forEach(function(e){e.setAttribute("aria-label",t[e.getAttribute("data-tl")])});
  buttons.forEach(function(b){b.setAttribute("aria-pressed",String(b.getAttribute("data-l")===l))});
  D.getElementById("privacy").href="privacy.html#"+l;
  shown=l;if(save)remember();
}
/* Jazyk spoločný s hrou (src/save/lang.ts): platí posledná voľba hráča. Adresa s #jazykom ju už nesmie prebiť.
   Starší kľúč číta hlásenie hry, keď sa nepodarí načítať. */
function remember(){
  try{localStorage.setItem("ultraseek-lang",shown);localStorage.setItem("ultraseek-web-lang",shown)}catch(e){}
  if(L.indexOf(location.hash.slice(1))>=0)history.replaceState(null,"",location.pathname+location.search);
}
buttons.forEach(function(b){b.addEventListener("click",function(){
  set(b.getAttribute("data-l"),true)})});
/* Hra sa otvorí v jazyku, v ktorom je práve zobrazený web. */
all('a[href="/hra/"]').forEach(function(a){a.addEventListener("click",remember);a.addEventListener("auxclick",remember)});
function read(k){try{return localStorage.getItem(k)}catch(e){return null}}
function inGame(){try{return JSON.parse(read("ultraseek:profile")).uiLang}catch(e){return null}}
/* Poradie: adresa (#de), posledná voľba, jazyk v profile hry, starší záznam, prehliadač, inak angličtina. */
function current(){
  return [location.hash.slice(1),read("ultraseek-lang"),inGame(),read("ultraseek-web-lang"),(navigator.language||"").slice(0,2).toLowerCase()]
    .filter(function(l){return L.indexOf(l)>=0})[0]||"en";
}
set(current());
/* Návrat z hry tlačidlom Späť alebo hra v druhej karte: jazyk sa mohol zmeniť. */
addEventListener("storage",function(e){if(e.key==="ultraseek-lang")set(current())});
addEventListener("pageshow",function(e){if(e.persisted)set(current())});
/* Mobil: riadok s odkazmi sa ukáže po začatí posúvania, prvý pohľad ostáva podľa predlohy. */
var top=D.getElementById("top");
function row(){top.classList.toggle("open",window.scrollY>40)}
top.classList.add("js");row();addEventListener("scroll",row,{passive:true});
})();
