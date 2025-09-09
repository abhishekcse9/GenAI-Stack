// Header.js
"use client";

import { Button } from "@/components/ui/button";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { Download } from "lucide-react";
import Link from "next/link";


export function Header() {
  return (
    <div className="bg-white border-b border-gray-200 px-6 py-3 flex items-center justify-between">
      <Link href="/" className="flex items-center space-x-2 hover:opacity-80 transition-opacity">
        <div className="w-6 h-6 bg-green-500 rounded-full flex items-center justify-center">
          <span className="text-white text-xs font-bold">G</span>
        </div>
        <span className="font-semibold text-gray-900">GenAI Stack</span>
      </Link>
      <div className="flex items-center space-x-4">
        <Button
          variant="outline"
          size="sm"
          className="flex items-center gap-2 text-gray-700 hover:bg-gray-200 transition-colors"
        >
          <Download className="h-4 w-4" />
          Save
        </Button>
        <Avatar>
          <AvatarImage src="https://avatar.vercel.sh/vercel.png" alt="@vercel" />
          <AvatarFallback>V</AvatarFallback>
        </Avatar>
      </div>
    </div>
  );
}
