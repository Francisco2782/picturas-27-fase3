# UC-VID-001, RN6 / REQ-VID-APLIC-003 e 047: ferramentas de imagem aplicáveis a vídeo.
#
# Cada entrada aponta para a ferramenta de imagem que já existe em Tools/, sem a alterar:
#   nome -> (módulo, classe, método, nome do parâmetro)
# O método é chamado tal como pelo serviço da ferramenta, com (entrada, saída, valor);
# só o leitor/escritor de imagens é trocado por um em memória (ver apply_tool.py).
#
# Para tornar aplicável a vídeo outra ferramenta que não altera as dimensões do
# fotograma, basta acrescentar uma linha aqui (e a definição dos parâmetros no serviço
# projects, em projects/video/apply.js). O código das ferramentas não muda (REQ-047).

TOOLS = {
    "brightness": ("brightness.brightness", "Brightness", "adjust_brightness", "brightness"),
    "contrast": ("contrast.contrast", "Contrast", "contrast_image", "contrastFactor"),
    "saturation": ("saturation.saturation", "Saturation", "saturation_image", "saturationFactor"),
    "binarization": ("binarization.binarization", "Binarization", "add_binarization", "threshold"),
}
