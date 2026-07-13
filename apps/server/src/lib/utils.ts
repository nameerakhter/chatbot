export function getErrorMessage(
  error: unknown,
  defaultErrorMessage = 'Something went wrong. Please try again later.',
): string {
  let errorMessage = defaultErrorMessage
  if (error instanceof Error) {
    errorMessage = error.message
  }
  return errorMessage
}

export function createLazyPromise<T>(
  factory: () => Promise<T>,
  cacheDuration: number = 100,
) {
  let data: Promise<T> | undefined
  let intialized: Date | undefined

  function lazyPromise() {
    if (
      !data ||
      (intialized &&
        new Date().getTime() - intialized.getTime() > cacheDuration)
    ) {
      data = factory()
      intialized = new Date()
    }
    return data
  }

  return lazyPromise
}
