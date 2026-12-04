export async function loadWasm(url = "./game-core.wasm") {
  try {
    const response = await fetch(url);
    if (!response.ok) throw new Error("Módulo WASM ainda não instalado");

    const result = await WebAssembly.instantiateStreaming(response, {});
    return result.instance.exports;
  } catch (error) {
    console.info("Executando núcleo JavaScript:", error.message);
    return null;
  }
}
