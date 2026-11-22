'use client'
import { Check, ChevronDown, ListFilter, Search, X } from "lucide-react";
import { AddMenu } from "@/components/userAdmin/ui/ActionButtons/AddMenu";
import { ManageCategory } from "@/components/userAdmin/ui/ActionButtons/ManageCategory";
import Switch from "./Switch";
import { EditMenu } from "./EditMenu";
import { useEffect, useRef, useState, useTransition } from "react";
import { MenuItem } from "@/types/MenuItemType";
import { useToast } from "@/context/ToastContext";
import { CategoryProps } from "@/types/MenuCategoyType";
import EmptyMenuItem from "./EmptyMenuItem";
import { Pagination } from "./Pagination";
import { useUserAdmin } from "@/context/UserAdminContext";
import Image from "next/image";
import { registerPushNotifications } from "@/constant/registerPushNotifications";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { LoadingSpinner } from "@/components/LoadingSpiner";
import { updateMenuItem } from "@/app/actions/businessItemsActions";
import { BranchProps } from "@/types/BranchType";

const tableHeads = ['Menu items', 'Descriptions', 'Zone', 'Category', 'Price', 'Availability']

type MenuTableProps = {
    menuItems: MenuItem[];
    menuCategories: CategoryProps[];
    currentPage: number;
    totalPages: number;
    totalItems: number;
    categoryId: string;
    search: string;
    branch: BranchProps
}

export default function MenuTable({branch, menuItems, menuCategories, currentPage, totalPages, totalItems, categoryId, search }: MenuTableProps) {
    const pathname = usePathname();
    const searchParams = useSearchParams();
    const router = useRouter()
    const [isPending, startTransition] = useTransition();
    
    
    const {showToast} = useToast()
    const [dropDown, setDropDown] = useState(false)
    const [togglingItemId, setTogglingItemId] = useState<string | null>(null);
    const dropdownRef = useRef<HTMLDivElement>(null)

    // What the user is typing. The URL only updates after they pause.
    const [searchInput, setSearchInput] = useState(search)

    // Worked out from the URL, so it always matches what's loaded
    const selectedCategory = menuCategories.find((c) => c._id === categoryId) ?? null

    // One helper for every URL change: set or remove params, then navigate
    const updateParams = (updates: Record<string, string | null>, mode: 'push' | 'replace' = 'push') => {
        const params = new URLSearchParams(searchParams.toString());

        Object.entries(updates).forEach(([key, value]) => {
            if (value) params.set(key, value);
            else params.delete(key);
        });

        const query = params.toString();
        const url = query ? `${pathname}?${query}` : pathname;

        startTransition(() => {
            if (mode === 'replace') router.replace(url);
            else router.push(url);
        });
    };

    const goToPage = (page: number) => {
        updateParams({ page: String(page) });
    };

    const selectCategory = (id: string | null) => {
        updateParams({ category: id, page: null });
        setDropDown(false);
    };

    // Search: wait 500ms after typing stops, then update ?q= and go back to page 1
    useEffect(() => {
        if (searchInput === search) return;

        const timer = setTimeout(() => {
            updateParams({ q: searchInput.trim() || null, page: null }, 'replace');
        }, 500);

        return () => clearTimeout(timer);
    }, [searchInput, search]);

    // Close the category dropdown when clicking outside it
    useEffect(() => {
        if (!dropDown) return;

        const handleClickOutside = (e: MouseEvent) => {
            if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
                setDropDown(false);
            }
        };

        document.addEventListener("mousedown", handleClickOutside);
        return () => document.removeEventListener("mousedown", handleClickOutside);
    }, [dropDown]);

    useEffect(() => {
        if (!branch?._id) return;

        // Use a 3-second timeout so the browser doesn't throw the permission 
        // popup exactly as the page is trying to render the UI. 
        const pushTimer = setTimeout(() => {
            registerPushNotifications(branch?._id);
        }, 3000);

        return () => clearTimeout(pushTimer);
    }, [branch?._id]);

    const getParentCategory = (categoryId: any) => {
        const id = typeof categoryId === 'object' ? categoryId?._id : categoryId;
        return menuCategories.find((c) => c._id === id);
    };

    const handleToggle = async (menu: MenuItem) => {
        const parentCat = getParentCategory(menu.categoryId);
        const isCategoryAvailable = parentCat ? parentCat.isAvailable : true;

        if (!isCategoryAvailable) {
            showToast("Category has to be available first", "error");
            return;
        }

        setTogglingItemId(menu._id ?? null);

        try {
          const result = await updateMenuItem({
            branchId: branch?._id,
            itemId: menu._id as string,
            updates: { isAvailable: !menu.isAvailable }
          })

          if ("error" in result) {
            showToast(result.error as string, "error");
          } else {
            showToast("Menu item visibility updated", "success");
          }
        } catch {
          showToast("Something went wrong. Check your connection.", "error");
        } finally {
          setTogglingItemId(null); 
        }
    }
    
    const formatNaira = (amount: number) => `₦${Math.round(amount).toLocaleString('en-NG')}`;

    return (
        <div className="bg-white h-full md:rounded-2xl border-t md:border-none border-gray-100">
            {/* Top Action Bar - Wraps on mobile */}
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center py-4 px-4 md:py-6 md:px-6 gap-4">
                
                {/* Search & Filter */}
                <div className="flex items-center gap-2 w-full sm:w-auto">
                    <div className="flex-1 sm:flex-none flex items-center gap-2 border-[#CFD9E4] bg-gray-50 md:bg-white border rounded-xl px-3 py-2">
                        <Search color="#667085" size={18} />
                        <input 
                            value={searchInput}
                            onChange={e => setSearchInput(e.target.value)}
                            placeholder="Search menu..."
                            className="outline-none bg-transparent w-full min-w-[120px] text-sm"
                        />
                    </div>

                    {/* Category Filter */}
                    <div ref={dropdownRef} className="relative shrink-0">
                        <button
                            type="button"
                            onClick={() => setDropDown(prev => !prev)}
                            className={`flex items-center gap-2 border rounded-xl px-3 py-2 text-sm font-medium transition-colors ${
                                selectedCategory
                                    ? 'border-[#68A544] bg-[#68A5441A] text-[#3F6B28]'
                                    : 'border-[#CFD9E4] bg-gray-50 md:bg-white text-[#203751] hover:bg-gray-50'
                            }`}
                        >
                            <ListFilter size={14} className={selectedCategory ? 'text-[#68A544]' : 'text-gray-500'} />
                            <span className="max-w-[90px] sm:max-w-[140px] truncate">
                                {selectedCategory ? selectedCategory.name : 'All'}
                            </span>

                            {selectedCategory ? (
                                <span
                                    role="button"
                                    aria-label="Clear category filter"
                                    onClick={(e) => { e.stopPropagation(); selectCategory(null); }}
                                    className="p-0.5 -mr-1 rounded-full hover:bg-[#68A54433] transition-colors"
                                >
                                    <X size={14} />
                                </span>
                            ) : (
                                <ChevronDown size={14} className={`text-gray-500 transition-transform duration-200 ${dropDown ? 'rotate-180' : ''}`} />
                            )}
                        </button>

                        {dropDown && (
                            <div className="absolute top-full mt-2 right-0 w-56 max-h-64 overflow-y-auto no-scrollbar bg-white border border-gray-100 shadow-xl rounded-xl z-50 py-1">
                                <p className="px-4 pt-2 pb-1 text-[11px] font-medium uppercase tracking-wider text-gray-400">
                                    Filter by category
                                </p>

                                <button
                                    type="button"
                                    onClick={() => selectCategory(null)}
                                    className={`w-full flex items-center justify-between px-4 py-2.5 text-sm text-left transition-colors ${
                                        !selectedCategory ? 'bg-[#68A5441A] text-[#3F6B28] font-medium' : 'text-gray-700 hover:bg-gray-50'
                                    }`}
                                >
                                    <span>All categories</span>
                                    {!selectedCategory && <Check size={14} className="text-[#68A544] shrink-0" />}
                                </button>

                                {menuCategories.filter(c => c.isAvailable).map(c => {
                                    const isActive = selectedCategory?._id === c._id;
                                    return (
                                        <button
                                            key={c._id}
                                            type="button"
                                            onClick={() => selectCategory(c._id ?? null)}
                                            className={`w-full flex items-center justify-between gap-2 px-4 py-2.5 text-sm text-left transition-colors ${
                                                isActive ? 'bg-[#68A5441A] text-[#3F6B28] font-medium' : 'text-gray-700 hover:bg-gray-50'
                                            }`}
                                        >
                                            <span className="truncate">{c.name}</span>
                                            {isActive && <Check size={14} className="text-[#68A544] shrink-0" />}
                                        </button>
                                    );
                                })}
                            </div>
                        )}
                    </div>
                </div>

                {/* Action Buttons */}
                <div className="flex items-center gap-2 w-full sm:w-auto overflow-x-auto no-scrollbar pb-1 sm:pb-0">
                    <AddMenu branchId={branch._id} categories={menuCategories} />
                    <ManageCategory branch={branch} branchId={branch?._id} branchSlug={branch?.slug} 
                        categories={menuCategories} totalItems={totalItems}  
                    />
                </div>
            </div>
            
            <div>
                {isPending ? (
                    <div className="py-20"><LoadingSpinner /></div>
                ) : menuItems.length === 0 ? (
                    <EmptyMenuItem />
                ) : (
                    <>
                        {/* DESKTOP TABLE VIEW */}
                        <div className="hidden md:block overflow-x-auto">
                            <table className="w-full">
                                <thead className="text-left bg-[#68A5441A]">
                                    <tr>
                                    {tableHeads.map((th, index) => (
                                        <th key={index} className="py-4 px-6 text-left font-normal text-gray-600">{th}</th>
                                    ))}
                                    </tr>
                                </thead>
                                <tbody>
                                    {menuItems.map((f) => {
                                        const parentCat = getParentCategory(f.categoryId);
                                        const visuallyAvailable = f.isAvailable && (parentCat ? parentCat.isAvailable : true);
                                        return(
                                            <tr key={f._id} className="group cursor-pointer text-[#333333] hover:bg-[#68A5440A] border-b border-gray-50">
                                                <td className="py-4 px-6 text-left flex items-center gap-3">
                                                    <div className="relative w-12 h-12 rounded-xl overflow-hidden bg-gray-100 shrink-0">
                                                        {f.image?.url ? <Image src={f.image.url} alt={f.name} fill className="object-cover" unoptimized /> : <div className="w-full h-full flex items-center justify-center bg-gray-100"><span className="text-[10px] text-gray-400">No Img</span></div>}
                                                    </div>
                                                    <span className="font-medium text-[#101828]">{f.name}</span>
                                                </td>                                                
                                                <td className="py-4 px-6"><p className="text-sm line-clamp-2 max-w-[200px] text-gray-500">{f.description}</p></td> 
                                                <td className="py-4 px-6"><p className="text-sm text-gray-500">{f.zoneId?.name}</p></td>
                                                <td className="py-4 px-6"><span className="px-3 py-1 bg-gray-100 rounded-full text-xs font-medium">{typeof f.categoryId === 'object' ? f.categoryId?.name : 'Uncategorized'}</span></td>
                                                <td className="py-4 px-6 font-bold text-[#F67D26]">{formatNaira(Number(f.price))}</td>
                                                <td className="py-4 px-6">
                                                    <div className="flex items-center gap-6">
                                                        <div className={`transition-opacity ${togglingItemId === f._id ? 'opacity-50 pointer-events-none' : ''}`}>
                                                            <Switch enabled={visuallyAvailable} onClick={() => handleToggle(f)}  />
                                                        </div>
                                                        <span className="opacity-0 group-hover:opacity-100 transition-opacity">
                                                            <EditMenu branch={branch} menu={f} branchId={branch._id} categories={menuCategories} />
                                                        </span>
                                                    </div>
                                                </td>
                                            </tr>
                                        )
                                    })}
                                </tbody>
                            </table>
                        </div>

                        {/* MOBILE LIST VIEW */}
                        <div className="md:hidden flex flex-col px-4 space-y-3 pb-6">
                            {menuItems.map((f) => {
                                const parentCat = getParentCategory(f.categoryId);
                                const visuallyAvailable = f.isAvailable && (parentCat ? parentCat.isAvailable : true);
                                return (
                                    <div key={f._id} className="bg-white border border-gray-100 rounded-2xl p-3 shadow-sm flex gap-3 relative overflow-hidden">
                                        {/* Visual Overlay for Out of Stock */}
                                        {!visuallyAvailable && <div className="absolute inset-0 bg-white/50 z-10 pointer-events-none"></div>}
                                        
                                        <div className="relative w-20 h-20 rounded-xl overflow-hidden bg-gray-100 shrink-0">
                                            {f.image?.url ? <Image src={f.image.url} alt={f.name} fill className="object-cover" unoptimized /> : <div className="w-full h-full flex items-center justify-center bg-gray-100"><span className="text-xs text-gray-400">No Img</span></div>}
                                        </div>
                                        
                                        <div className="flex-1 flex flex-col justify-between">
                                            <div>
                                                <div className="flex justify-between items-start mb-1">
                                                    <h3 className="font-bold text-[#101828] text-sm leading-tight pr-2">{f.name}</h3>
                                                    <span className="font-bold text-[#F67D26] text-sm shrink-0">{formatNaira(Number(f.price))}</span>
                                                </div>
                                                <p className="text-xs text-gray-500 line-clamp-1">{f.description}</p>
                                            </div>
                                            
                                            <div className="flex justify-between items-center mt-2 z-20">
                                                <span className="text-[10px] bg-gray-100 text-gray-600 px-2 py-0.5 rounded-md font-medium">
                                                    {typeof f.categoryId === 'object' ? f.categoryId?.name : 'Uncategorized'}
                                                </span>
                                                
                                                <div className="flex items-center gap-3">
                                                    <EditMenu branch={branch} menu={f} branchId={branch._id} categories={menuCategories} />
                                                    <div className={togglingItemId === f._id ? 'opacity-50' : ''}>
                                                        <Switch enabled={visuallyAvailable} onClick={() => handleToggle(f)} />
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                )
                            })}
                        </div>

                        <div className="px-4 py-2 md:p-0">
                            <Pagination currentPage={currentPage} totalPages={totalPages} onPageChange={goToPage} />
                        </div>
                    </> 
                )}
            </div>
        </div>
    )
}