import { clsx, type ClassValue } from "clsx";
import { File, FileArchive, FileText, Image, Music } from "lucide-react";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export const getFileIcon = (fileType: string) => {
  if (fileType.startsWith('image/')) return Image;
  if (fileType.startsWith('audio/')) return Music;
  if (fileType.includes('pdf')) return FileText;
  if (fileType.includes('doc')) return FileText;
  if (fileType.includes('zip') || fileType.includes('rar')) return FileArchive;
  return File;
};

export const getFileStyles = (fileType: string) => {
  if (fileType.startsWith('image/')) {
    return {
      bg: 'bg-pink-100/50 dark:bg-pink-900/20',
      text: 'text-pink-500'
    };
  }
  if (fileType.startsWith('audio/')) {
    return {
      bg: 'bg-purple-100/50 dark:bg-purple-900/20',
      text: 'text-purple-500'
    };
  }
  if (fileType.includes('pdf')) {
    return {
      bg: 'bg-red-100/50 dark:bg-red-900/20',
      text: 'text-red-500'
    };
  }
  if (fileType.includes('doc')) {
    return {
      bg: 'bg-blue-100/50 dark:bg-blue-900/20',
      text: 'text-blue-500'
    };
  }
  if (fileType.includes('zip') || fileType.includes('rar')) {
    return {
      bg: 'bg-yellow-100/50 dark:bg-yellow-900/20',
      text: 'text-yellow-500'
    };
  }
  return {
    bg: 'bg-gray-100/50 dark:bg-gray-900/20',
    text: 'text-gray-500'
  };
};

export const formatFileSize = (bytes: number) => {
  if (bytes === 0) return '0 Bytes';
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
};

export const isHTML = (str: string): boolean => {
  const hasHTMLTags = /<[a-z][\s\S]*>/i.test(str);
  
  if (!hasHTMLTags) return false;

  const doc = new DOMParser().parseFromString(str, 'text/html');
  
  return Array.from(doc.body.childNodes).some(node => 
    node.nodeType === 1 && 
    !(node.nodeName === 'P' && node.childNodes.length === 1 && node.firstChild?.nodeType === 3)
  );
};

const markdownPatterns = [
  /^#{1,6}\s/, // Headers
  /\*\*.*?\*\*/, // Bold
  /\_\_.*?\_\_/, // Bold with underscore
  /\*.*?\*/, // Italic
  /\_.*?\_/, // Italic with underscore
  /\[.*?\]\(.*?\)/, // Links
  /\`{1,3}[^`]*\`{1,3}/, // Inline code or code blocks
  /^\s*[\*\-\+]\s/, // Unordered lists
  /^\s*\d+\.\s/, // Ordered lists
  /^\s*>\s/, // Blockquotes
  /\|.*\|/, // Tables
  /^\s*---/, // Horizontal rules
  /!\[.*?\]\(.*?\)/, // Images
];

export const isMarkdown = (str: string): boolean => {
  return markdownPatterns.some(pattern => pattern.test(str)) ||
    str.includes("```") ||
    str.includes("- [ ]") ||
    str.includes("- [x]") ||
    /\[\^[^\]]*\]/.test(str);
};