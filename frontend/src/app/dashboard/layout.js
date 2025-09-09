"use client";

import { Inter } from "next/font/google";
import "../globals.css";
import { ReactFlowProvider } from 'reactflow';
import { Toaster } from "@/components/ui/sonner"

const inter = Inter({ subsets: ["latin"] });

export default function RootLayout({ children }) {
  return (
    <ReactFlowProvider>
      <html lang="en">
        <body className={inter.className}>
          {children}
          <Toaster />
        </body>
      </html>
    </ReactFlowProvider>
  )
}
