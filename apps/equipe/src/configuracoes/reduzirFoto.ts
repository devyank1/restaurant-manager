import { recorteQuadrado } from './recorte'

const LADO = 256

/** Foto do celular/PC → JPEG 256×256 do centro (fica bem abaixo dos 200 KB da API). */
export async function reduzirFoto(arquivo: File): Promise<Blob> {
  let imagem: ImageBitmap
  try {
    imagem = await createImageBitmap(arquivo, { imageOrientation: 'from-image' })
  } catch {
    throw new Error('Não consegui abrir essa imagem. Tente uma foto JPG ou PNG.')
  }
  const { sx, sy, lado } = recorteQuadrado(imagem.width, imagem.height)
  const tela = document.createElement('canvas')
  tela.width = LADO
  tela.height = LADO
  const ctx = tela.getContext('2d')
  if (!ctx) throw new Error('Seu navegador não conseguiu preparar a foto.')
  ctx.drawImage(imagem, sx, sy, lado, lado, 0, 0, LADO, LADO)
  imagem.close()
  return new Promise((resolve, reject) =>
    tela.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('Seu navegador não conseguiu preparar a foto.'))),
      'image/jpeg',
      0.85,
    ),
  )
}
