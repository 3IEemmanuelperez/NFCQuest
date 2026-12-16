// El diccionario español (castellano): las mismas claves que fr.ts. Una clave que falte vuelve al francés.
// Los términos siguen el léxico validado (Comunidad, Gesta, Alba, Ocaso…) y el SRD 5.2.1 en español.
import type { Dictionnaire } from './index';

export const es: Dictionnaire = {
  // ---------------------------------------------------------------- la barra inferior
  'onglet.grimoire': 'Grimorio',
  'onglet.quete': 'Gesta',
  'onglet.des': 'Dados',

  // ---------------------------------------------------------------- común
  'commun.termine': 'Hecho',

  // ---------------------------------------------------------------- Ajustes
  'reglages.titre': 'Ajustes',
  'reglages.langue': 'Idioma',
  'reglages.langue.aide': 'Las reglas y el bestiario del SRD siguen el idioma elegido; tus mundos, tu diario y tus notas se quedan tal como los escribiste.',
  'reglages.des': 'Los dados',
  'reglages.son': 'Sonido de los dados',
  'reglages.quete': 'Gesta',
  'reglages.journalOuvert': 'Diario abierto al llegar',
  'reglages.voyage': 'Viaje',
  'reglages.rations': 'Raciones: una ración por cada noche en el campamento',
  'reglages.marcheForcee': 'Marcha forzada: una tirada de Constitución por cada hora más allá de 8 h de viaje',
  'reglages.bestiaire': 'Bestiario',
  'reglages.ficheRepliee': 'Fichas plegadas: Atributos, Acciones y lo demás cerrados al principio',
  'reglages.cartes': 'Mapas',
  'reglages.carteHabillage': 'Ornamentos: rosa de los vientos, cartela y escala',
  'reglages.donjon': 'Mazmorra',
  'reglages.donjonPosition': 'Mostrar la posición y la dirección (Pos 12/07 · Dir Norte)',
  'reglages.couleur': 'Color del alambre',
  'reglages.couleur.vert': 'Verde',
  'reglages.couleur.orange': 'Naranja',
  'reglages.rencontres': 'Monstruos errantes',
  'reglages.rencontres.jamais': 'Nunca',
  'reglages.rencontres.rares': 'Raros',
  'reglages.rencontres.normales': 'Normales',
  'reglages.rencontres.frequentes': 'Frecuentes',
  'reglages.essais': 'Pruebas sin NFC',
  'reglages.simuler': 'Simular una insignia',

  // ---------------------------------------------------------------- Uy: los errores
  'oups.reveil.titre': 'El archivo se había dormido.',
  'oups.reveil.texte': 'Safari corta a veces el vínculo con tus datos cuando la app pasa mucho tiempo en reposo. No se ha perdido nada: el archivo se ha vuelto a abrir; toca «Reanudar» para recargar la pantalla.',
  'oups.reprendre': 'Reanudar',
  'oups.titre': '¡Uy! Esta pantalla ha encontrado un error.',
  'oups.capture': 'Haz una captura de pantalla de este recuadro y envíala: indica dónde buscar.',
  'oups.reessayer': 'Reintentar',
  'oups.attente.titre': 'El registro de la insignia no termina.',
  'oups.attente.texte': 'Versión {version}. Cierra la app por completo (y las demás pestañas abiertas en Questaria) y vuelve a abrirla. Si vuelve a ocurrir, envía una captura de este mensaje.',

  // ---------------------------------------------------------------- Estado de la app (Ajustes)
  'statut.verification': 'comprobando…',
  'statut.accorde': 'protegido contra el borrado',
  'statut.refuse': 'no garantizado por el navegador',
  'statut.indisponible': 'no disponible en este navegador',
  'statut.reseau': 'Red',
  'statut.enLigne': 'en línea',
  'statut.horsLigne': 'sin conexión',
  'statut.sansReseau': 'Sin red',
  'statut.pret': 'lista',
  'statut.prochainLancement': 'en el próximo inicio',
  'statut.stockage': 'Almacenamiento',
  'statut.version': 'Versión',
  'statut.notice': 'Leer el manual',

  // ---------------------------------------------------------------- El inicio
  'demarrage.entrer': 'Entrar en Questaria',
  'demarrage.version': 'Versión: {version}',
  'demarrage.toucher': 'toca para entrar',

  // ---------------------------------------------------------------- Copia de seguridad
  'sauvegarde.jamais': 'nunca',
  'sauvegarde.aujourdhui': 'hoy',
  'sauvegarde.hier': 'ayer',
  'sauvegarde.ilYa': 'hace {n} días',
  'sauvegarde.faite': 'Copia hecha. Guarda este archivo en Archivos o en iCloud Drive.',
  'sauvegarde.illisible': 'No se puede leer este archivo.',
  'sauvegarde.restauree': 'Restauración terminada: la app ha vuelto al estado de la copia.',
  'sauvegarde.restaurer.titre': '¿Restaurar?',
  'sauvegarde.du': 'Copia del {date}',
  'sauvegarde.quetes.un': '{n} gesta',
  'sauvegarde.quetes.plusieurs': '{n} gestas',
  'sauvegarde.journees.un': '{n} jornada',
  'sauvegarde.journees.plusieurs': '{n} jornadas',
  'sauvegarde.entrees.un': '{n} entrada de diario',
  'sauvegarde.entrees.plusieurs': '{n} entradas de diario',
  'sauvegarde.remplacer': 'Va a **sustituir todo** lo que contiene la app en este momento.',
  'sauvegarde.remplacerAvec': 'Va a **sustituir todo** lo que contiene la app en este momento ({entrees}).',
  'sauvegarde.restaurerCette': 'Restaurar esta copia',
  'sauvegarde.annuler': 'Cancelar',
  'sauvegarde.titre': 'Copia de seguridad',
  'sauvegarde.derniere': 'Última copia: {quand}.',
  'sauvegarde.sauvegarder': 'Hacer una copia',
  'sauvegarde.sauvegarder.aide': 'Toda tu partida en un solo archivo. En el menú que se abre, elige «Guardar en Archivos» y después iCloud Drive.',
  'sauvegarde.maintenant': 'Hacer la copia ahora',
  'sauvegarde.restaurer': 'Restaurar',
  'sauvegarde.restaurer.aide': 'Retomar una partida desde un archivo de copia, en este teléfono o en otro.',
  'sauvegarde.choisir': 'Elegir un archivo de copia…',
  'sauvegarde.retour': 'Volver',
  'sauvegarde.rappel': 'Última copia: {quand}. Un archivo de copia protege tu partida.',

  // ---------------------------------------------------------------- Común
  'commun.jour': 'día {n}',
  'commun.horsQuete': 'fuera de una gesta',
  'commun.momentFort': 'Momento destacado',
  'commun.modifier': 'Modificar: {quoi}',

  // ---------------------------------------------------------------- Momentos, modos y desenlaces
  'moment.matin': 'mañana',
  'moment.apres-midi': 'tarde',
  'moment.soir': 'anochecer',
  'moment.nuit': 'noche',

  // ---------------------------------------------------------------- Modos, vínculos y desenlaces de las gestas
  'mode.en-route': 'en camino',
  'mode.sur-place': 'en el lugar',
  'lien.separation': 'la comunidad se separó',
  'lien.rencontre': 'nacida de un encuentro',
  'lien.suite': 'continuación de',
  'issue.accomplie': 'cumplida',
  'issue.heroique': 'cumplida heroicamente',
  'issue.echouee': 'fracasada',
  'issue.abandonnee': 'abandonada',

  // ---------------------------------------------------------------- Las insignias
  'badge.aube': 'Alba',
  'badge.crepuscule': 'Ocaso',
  'badge.memoire': 'Memoria',
  'badge.route': 'Camino',
  'badge.lieu': 'Lugar',
  'badge.rencontre': 'Encuentro',
  'badge.combat': 'Combate',
  'badge.trouvaille': 'Hallazgo',
  'badge.fil': 'Hilo',
  'badge.bestiaire': 'Bestiario',
  'badge.evenement': 'Acontecimiento',
};
