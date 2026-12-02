"use client";

import { createContext, useContext } from "react";

// Whether this device has prices turned on in Ajustes (off by default). The shell
// sets it from the cookie so client screens and forms can hide money too.
const PricesContext = createContext(false);

export const PricesProvider = PricesContext.Provider;
export const usePricesShown = () => useContext(PricesContext);
