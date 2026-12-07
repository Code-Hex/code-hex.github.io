export interface SuspenseReader<T extends any> {
  read(): T;
}

const wrapPromise = <T extends unknown>(
  promise: Promise<T>,
): SuspenseReader<T> => {
  let status = 'pending';
  let result: T;

  const suspender = promise.then(
    (r) => {
      status = 'fulfilled';
      result = r;
    },
    (e) => {
      status = 'rejected';
      result = e;
    },
  );

  const read = (): T => {
    if (status === 'pending') {
      throw suspender;
    }
    if (status === 'rejected') {
      throw result;
    }
    return result;
  };

  return { read };
};

export const wrap4Suspense = <T extends unknown>(promise: Promise<T>) => {
  return wrapPromise(promise);
};

// Like wrap4Suspense, but the promise is only created on the first read().
// Used for work that must not start during server rendering (e.g. WebCrypto
// key generation, which the old page loaded with ssr: false).
export const lazy4Suspense = <T extends unknown>(
  factory: () => Promise<T>,
): SuspenseReader<T> => {
  let reader: SuspenseReader<T> | null = null;
  return {
    read: () => {
      if (reader === null) {
        reader = wrapPromise(factory());
      }
      return reader.read();
    },
  };
};
