// Short explanations shown next to the trickier fields, in plain words for people
// who know their trains but not the jargon.

import { msg } from "@/lib/i18n/translate";

export const HELP = {
  scale: msg(
    "El tamaño del modelo comparado con el tren real. H0 (1:87) es la más común; N (1:160) es más pequeña y Z (1:220) la más pequeña de todas. Viene en la caja, junto a la referencia.",
  ),
  catalogRef: msg(
    "El número del modelo en el catálogo del fabricante, por ejemplo «73845» en Roco. Está en la caja, en la etiqueta o en el código de barras.",
  ),
  epoch: msg(
    "Las épocas NEM dividen la historia del ferrocarril en etapas: I (hasta 1920), II (1920–1950), III (1950–1970), IV (1970–1990), V (1990–2006) y VI (desde 2006). Sirven para saber qué trenes pudieron circular juntos. Suele venir en la caja con un número romano.",
  ),
  roadNumber: msg(
    "El número que lleva pintado el tren real en el lateral, por ejemplo «333.014» o «103 113-7». Sirve para distinguir dos modelos de la misma serie.",
  ),
  wheelArrangement: msg(
    "Cómo se reparten los ejes de la locomotora. Las letras son ejes con motor (B = dos juntos, C = tres) y los números, ejes sin motor. Por ejemplo, «Bo'Bo'» son dos bogies de dos ejes motores cada uno.",
  ),
  protocol: msg(
    "El «idioma» digital que entiende la locomotora. DCC es el más extendido; mfx es el de Märklin. Si no lo sabes, suele venir en la caja o en las instrucciones.",
  ),
  decoder: msg(
    "El pequeño circuito dentro de la locomotora que recibe las órdenes de la central digital: velocidad, luces, sonido…",
  ),
  address: msg(
    "El número con el que llamas a esta locomotora desde la central digital, como el número de teléfono del tren. Dos locomotoras en la vía no deberían tener el mismo.",
  ),
  current: msg(
    "Cómo llega la electricidad a la vía en analógico. Continua (2 carriles) es lo habitual en casi todas las marcas; alterna (3 carriles, con un carril central de puntos) es el sistema de Märklin.",
  ),
  interface: msg(
    "El enchufe donde se coloca el decoder si un día la quieres hacer digital. Viene en las instrucciones, por ejemplo «Next18» o «PluX22».",
  ),
  coupler: msg(
    "La pieza que engancha unos vagones con otros. Conviene que todos los de un mismo tren tengan el mismo tipo.",
  ),
  ean: msg("El número del código de barras de la caja, normalmente de 13 cifras."),
} as const;
