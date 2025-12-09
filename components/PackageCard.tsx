import React from 'react';
import { PackageItem } from '../types';
import { CheckCircle, MapPin, Clock } from 'lucide-react';

interface PackageCardProps {
  item: PackageItem;
  onToggle: (id: string) => void;
  onDelete: (id: string) => void;
  onClick: (item: PackageItem) => void;
}

const PackageCard: React.FC<PackageCardProps> = ({ item, onToggle, onDelete, onClick }) => {
  const isCompleted = item.status === 'completed';

  return (
    <div
      className={`relative mb-3 p-4 rounded-xl border transition-all duration-200 shadow-sm cursor-pointer
      ${isCompleted
          ? 'bg-slate-100 border-slate-200 opacity-70'
          : 'bg-white border-blue-100 shadow-blue-50 active:bg-blue-50'}`}
      onClick={() => onClick(item)}
    >
      <div className="flex justify-between items-start">
        {/* Left Content */}
        <div className="flex-1">
          <div className="flex items-center space-x-2 mb-1">
            <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${isCompleted ? 'bg-slate-200 text-slate-500' : 'bg-blue-100 text-blue-700'}`}>
              {item.courier || "快递"}
            </span>
            <span className="text-xs text-slate-400 flex items-center">
              <Clock className="w-3 h-3 mr-1" />
              {new Date(item.createdAt).toLocaleDateString()}
            </span>
          </div>

          <div className={`text-2xl font-mono font-bold tracking-tight my-2 ${isCompleted ? 'text-slate-400 line-through' : 'text-slate-800'}`}>
            {item.code}
          </div>

          <div className="flex items-center text-sm text-slate-500">
            <MapPin className="w-3.5 h-3.5 mr-1 text-slate-400" />
            <span className="truncate max-w-[200px]">{item.location || "未知位置"}</span>
          </div>
        </div>

        {/* Right Action - Stop propagation to prevent opening detail modal when checking off */}
        <button
          onClick={(e) => {
            e.stopPropagation();
            onToggle(item.id);
          }}
          className={`p-3 rounded-full transition-colors flex items-center justify-center z-10`}
        >
          {isCompleted ? (
            <div className="w-6 h-6 rounded-full bg-green-500 flex items-center justify-center">
              <svg className="w-4 h-4 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
              </svg>
            </div>
          ) : (
            <div className="w-6 h-6 rounded-full border-2 border-slate-300 hover:border-green-500 transition-colors" />
          )}
        </button>
      </div>
    </div>
  );
};

export default PackageCard;
