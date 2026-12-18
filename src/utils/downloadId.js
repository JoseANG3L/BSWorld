import { v5 as uuidv5 } from 'uuid';

// Las descargas antiguas no tienen id. Su URL y posición permiten calcular
// el mismo identificador al abrir el editor y al leer los contadores actuales.
export function withDownloadId(download, index) {
  if (download.id) return download;
  return {
    ...download,
    id: uuidv5(JSON.stringify([download.url, index]), uuidv5.URL)
  };
}
