import {
  ApolloClient,
  ApolloLink,
  InMemoryCache,
  createHttpLink,
  from,
} from "@apollo/client";
import { onError } from "@apollo/client/link/error";
import { REFRESH_TOKEN } from "../modules/auth/graphql/queries";
import { Observable } from "@apollo/client/core";

let refreshPromise = null;

/**
 * Cada login abre una sesión nueva. Una petición lanzada antes (por ejemplo,
 * la comprobación de perfil al abrir la página) puede fallar con 401 cuando
 * el login ya terminó: ese fallo es de la sesión anterior y no debe cerrar
 * la nueva.
 */
let authEpoch = 0;
export const getAuthEpoch = () => authEpoch;
export const startAuthSession = () => {
  authEpoch += 1;
  refreshPromise = null;
};

const authEpochLink = new ApolloLink((operation, forward) => {
  operation.setContext({ authEpoch });
  return forward(operation);
});

const errorLink = onError(({ graphQLErrors, operation, forward }) => {
  const unauthorized = graphQLErrors?.some(
    (error) =>
      String(error.extensions?.code) === "401" &&
      (error.message === "Unauthorized" ||
        error.message === "UnauthorizedError"),
  );

  if (!unauthorized || operation.getContext().skipAuthRefresh) {
    return;
  }

  const epoch = operation.getContext().authEpoch;
  if (epoch !== authEpoch) {
    return;
  }

  const clearAuthentication = () => {
    if (epoch !== authEpoch) return;
    localStorage.removeItem("isAuthenticated");
    localStorage.removeItem("userAuthenticated");
    window.dispatchEvent(new Event("auth-failed"));
  };

  if (operation.getContext().authRefreshRetried) {
    clearAuthentication();
    return;
  }

  if (!refreshPromise) {
    const promise = client
      .mutate({
        mutation: REFRESH_TOKEN,
        context: { skipAuthRefresh: true },
      })
      .then(({ data }) => {
        if (!data?.refresh?.accessToken) {
          throw new Error("El backend no devolvió un token de acceso renovado");
        }
      })
      .catch((error) => {
        console.error("Error al refrescar el token:", error);
        clearAuthentication();
        throw error;
      })
      .finally(() => {
        if (refreshPromise === promise) refreshPromise = null;
      });
    refreshPromise = promise;
  }

  operation.setContext({ authRefreshRetried: true });

  return new Observable((observer) => {
    let subscription;
    let cancelled = false;

    refreshPromise
      .then(() => {
        if (cancelled) return;

        subscription = forward(operation).subscribe({
          next: observer.next.bind(observer),
          error: observer.error.bind(observer),
          complete: observer.complete.bind(observer),
        });
      })
      .catch((error) => {
        if (!cancelled) observer.error(error);
      });

    return () => {
      cancelled = true;
      subscription?.unsubscribe();
    };
  });
});

const httpLink = createHttpLink({
  uri: import.meta.env.VITE_API_URL,
  credentials: "include",
  headers: {
    "Content-Type": "application/json",
  },
});

// Cliente con más opciones de debug
export const client = new ApolloClient({
  link: from([authEpochLink, errorLink, httpLink]),
  cache: new InMemoryCache({
    typePolicies: {
      // Filas de clasificaciones (productos, vendedores, clientes...): su id es
      // el de entidades distintas, así que no sirve para identificarlas en caché
      StatisticsRanking: { keyFields: false },
      // Referencia de impuestos (tienda, negocio, trabajador, impuesto,
      // usuario): el mismo tipo para entidades distintas con ids que coinciden
      TaxNamed: { keyFields: false },
    },
  }),
  defaultOptions: {
    watchQuery: {
      fetchPolicy: "network-only",
    },
    query: {
      fetchPolicy: "network-only",
    },
  },
  connectToDevTools: true, // Esto ayudará a debuggear en las DevTools
});
