/** Test resolve hook: the optional LibreOffice kit is not installed. */
export async function resolve(specifier, context, next) {
  if (specifier === '@deepseek-ai/libreoffice-kit' || specifier.startsWith('@deepseek-ai/libreoffice-kit/')) {
    throw Object.assign(new Error(`Cannot find package '${specifier}'`), { code: 'ERR_MODULE_NOT_FOUND' })
  }
  return next(specifier, context)
}
