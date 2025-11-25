'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

export default function Header() {
  const pathname = usePathname();

  return (
    <header className="flex items-center justify-between whitespace-nowrap border-b border-solid border-b-white/10 px-6 py-3 bg-[#f6f6f8] dark:bg-[#111121] fixed top-0 left-0 right-0 z-50">
      <div className="flex items-center gap-8">
        <div className="flex items-center gap-4 text-black dark:text-white">
          <div className="size-6">
            <svg fill="currentColor" viewBox="0 0 48 48" xmlns="http://www.w3.org/2000/svg">
              <path clipRule="evenodd" d="M24 18.4228L42 11.475V34.3663C42 34.7796 41.7457 35.1504 41.3601 35.2992L24 42V18.4228Z" fillRule="evenodd"></path>
              <path clipRule="evenodd" d="M24 8.18819L33.4123 11.574L24 15.2071L14.5877 11.574L24 8.18819ZM9 15.8487L21 20.4805V37.6263L9 32.9945V15.8487ZM27 37.6263V20.4805L39 15.8487V32.9945L27 37.6263ZM25.354 2.29885C24.4788 1.98402 23.5212 1.98402 22.646 2.29885L4.98454 8.65208C3.7939 9.08038 3 10.2097 3 11.475V34.3663C3 36.0196 4.01719 37.5026 5.55962 38.098L22.9197 44.7987C23.6149 45.0671 24.3851 45.0671 25.0803 44.7987L42.4404 38.098C43.9828 37.5026 45 36.0196 45 34.3663V11.475C45 10.2097 44.2061 9.08038 43.0155 8.65208L25.354 2.29885Z" fillRule="evenodd"></path>
            </svg>
          </div>
          <h2 className="text-black dark:text-white text-lg font-bold leading-tight tracking-[-0.015em]">ArtSpace</h2>
        </div>
        <div className="hidden md:flex items-center gap-9">
          <Link 
            href="/" 
            className={`text-sm font-medium leading-normal ${
              pathname === '/' 
                ? 'text-primary dark:text-primary-dark' 
                : 'text-gray-600 dark:text-gray-300'
            }`}
          >
            Dashboard
          </Link>
          <Link 
            href="/series" 
            className={`text-sm font-medium leading-normal ${
              pathname === '/series' 
                ? 'text-primary dark:text-primary-dark' 
                : 'text-gray-600 dark:text-gray-300 hover:text-primary dark:hover:text-primary-dark'
            }`}
          >
            Series
          </Link>
        </div>
      </div>
      <div className="flex flex-1 justify-end gap-4 items-center">
        <label className="flex flex-col min-w-40 !h-10 max-w-64">
          <div className="flex w-full flex-1 items-stretch rounded-lg h-full">
            <div className="text-gray-400 dark:text-gray-500 flex border-none bg-gray-200 dark:bg-[#111121] items-center justify-center pl-3 rounded-l-lg border-r-0">
              <span className="material-symbols-outlined">search</span>
            </div>
            <input 
              className="form-input flex w-full min-w-0 flex-1 resize-none overflow-hidden rounded-lg text-black dark:text-white focus:outline-0 focus:ring-0 border-none bg-gray-200 dark:bg-[#111121] focus:border-none h-full placeholder:text-gray-400 dark:placeholder:text-gray-500 pl-2 text-base font-normal leading-normal" 
              placeholder="Search" 
            />
          </div>
        </label>
        <div className="bg-center bg-no-repeat aspect-square bg-cover rounded-full size-10" 
             style={{backgroundImage: 'url("https://lh3.googleusercontent.com/aida-public/AB6AXuC_wFdL9tSfLkYOnZH6PYvseqyQ4s-64l4zQ6Dgs-akV8iZgWatP3DHTigx7-7bFedsZugNLT88nJIbLr7mzgXG2QqUeKNOxmmhJ_wWX3mDiByUjSQNgHqX1iNRcflighwfq5ki_1WP-PU35EQYen8-3T3T1dHh84L507aDNfFFvzGRtJn6Nr_zfwb_UzWz3r4xGmGhRaLVZdOcdPvri4U6VRKMR6V1AV0LV9Giuip4SwIHhmjVyWpoiCv9gcymRf7jKlKGhkx6J18")'}}>
        </div>
      </div>
    </header>
  );
}
