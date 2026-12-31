// Confere os primeiros bytes: o texto diz "image/png", mas o conteúdo tem que ser mesmo uma imagem.
const ASSINATURAS = { jpeg: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff,
  png: (b) => b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
  webp: (b) => b.subarray(0, 4).toString('latin1') === 'RIFF' && b.subarray(8, 12).toString('latin1') === 'WEBP' };

/** A imagem em "data:image/...;base64," é mesmo do tipo que diz ser? (o formato do texto já foi conferido no schema) */
exports.imagemValida = (dataUrl) => {
  const [, tipo, base64] = dataUrl.match(/^data:image\/(\w+);base64,(.+)$/) || [];
  return Boolean(ASSINATURAS[tipo]?.(Buffer.from(base64.slice(0, 32), 'base64')));
};
