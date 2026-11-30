// Source : onglet Activités du classeur activites_ia.xlsx.
// Chaque ligne contient le nom (B), l’énergie en Wh (C), le message (D) et l’identifiant (A).
const activities = [
    ["Poser une question simple à l’IA", 0.34, "Réponse d’environ 30 mots.", "IA-01"],
    ["Générer avec l'IA un texte d'une page", 2.4, "Réponse élaborée d’environ 500 mots. Une première demande de génération suivie par deux demandes de raffinement du texte.", "IA-02"],
    ["Générer avec l'IA une image", 4, "Image de 1024 × 1024 pixels à partir d’une description. Une première demande de génération suivie par une demande de raffinement de l'image.", "IA-03"],
    ["Générer avec l'IA une vidéo de 3 secondes", 260, "Vidéo de 3 secondes à partir d’une description. Une première demande de génération suivie par une demande de raffinement de la vidéo.", "IA-04"],
    ["Générer avec l'IA 100 lignes de code", 4, "Avec Codex à partir d’une consigne précise. Une première demande de génération suivie par une demande de raffinement du code.", "IA-05"],
    ["Faire une recherche Google classique", 0.3, "Sans résumé généré par l’IA (-ia)", "WEB-01"],
    ["Regarder 1 h de Netflix sur iPad à la maison", 93, "via Wi-Fi. Comprend l'énergie dépensée par les serveurs, le réseau fixe et la boîte modem/router du domicile.", "WEB-02"],
    ["Regarder YouTube pendant 1h à la maison", 37.4, "720p via Wi-Fi.  Comprend l'énergie dépensée par les serveurs, le réseau fixe et la boîte modem/router du domicile.", "WEB-03"],
    ["Faire un appel vidéo (Snapchat) de 1 h avec mon ami.e à la maison", 23.1, "via Wi-Fi. Comprend l'énergie dépensée par les serveurs de Snapchat, transit internet, le réseau fixe et la boîte modem/router du domicile pour les 2 participants.", "WEB-04a"],
    ["Faire un appel vidéo (Snapchat) de 1 h avec mon ami.e à l'extérieur (4G/5G)", 71.4, "via 4G/5G. Comprend l'énergie dépensée par le réseau mobile, transit Internet hors opérateur et serveurs de Snapchat pour les 2 participants.", "WEB-04"],
    ["Faire un appel audio (Snapchat) de 1 h avec mon ami.e à l'extérieur (4G/5G)", 4.1, "via 4G/5G. Comprend l'énergie dépensée par le réseau mobile, transit Internet hors opérateur et serveurs de Snapchat pour les 2 participants.", "WEB-05"],
    ["Regarder TikTok pendant 1h à l'extérieur (4G/5G)", 88.1, "via 4G/5G. Comprend l'énergie dépensée par le réseau mobile, transit Internet hors opérateur et serveurs.", "WEB-06"],
    ["Regarder TikTok pendant 1h à la maison", 30.2, "via Wi-Fi. Comprend l'énergie dépensée par les serveurs, le réseau fixe et la boîte modem/router du domicile.", "WEB-06b"],
    ["Jouer à Roblox pendant 1 h sur iPad à la maison", 9.5, "via WiFi. Comprend l'énergie dépensée par l'infrastructure Roblox, transit internet, le réseau fixe et la boîte modem/router du domicile. Estimation par joueur.", "WEB-07"],
];

const dayActivityColors = {
    'WEB-03': '#468BB8',
    'WEB-07': '#8473BD',
    'WEB-06': '#D59A42',
    'WEB-04': '#78B3A7',
    'WEB-02': '#C46D70',
    'IA-01': '#A6AD56',
    'IA-02': '#C3A16D',
    'IA-03': '#B47DAA',
    'IA-04': '#C95743',
};

function dayActivityColor(id) {
    const baseId = { 'WEB-04a': 'WEB-04', 'WEB-06b': 'WEB-06' }[id] ?? id;
    return dayActivityColors[baseId] ?? '#647084';
}
