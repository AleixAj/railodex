"use client";

import { createContext, useContext } from "react";

// True while a visitor is trying the demo without an account. The shell sets it
// so any screen can hide what the demo can't do, like uploading files.
const DemoContext = createContext(false);

export const DemoProvider = DemoContext.Provider;
export const useIsDemo = () => useContext(DemoContext);

/** The note shown where an upload would go. */
export const DEMO_UPLOAD_NOTE = "En la demo no se pueden subir archivos. Con tu cuenta, sí.";
