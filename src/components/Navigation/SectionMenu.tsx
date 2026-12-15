/**
 * SectionMenu - Меню выбора разделов
 *
 * @description Выпадающее меню с группами разделов
 * @author el-bez Team
 * @version 1.0.1 секции получаю загрузкой из констант
 */

import type { SectionType } from '@/types';
import { User, 
  // Factory, 
  // Gauge 
} from 'lucide-react';
import { SECTIONS, NON_INDUSTRIAL_SECTIONS as BASE_NON_INDUSTRIAL_SECTIONS  } from '@/constants/sections';

interface SectionInfoWithActive {
  id: SectionType;
  name: string;
  description: string;
  totalQuestions: number;
  totalTickets: number;
  isActive: boolean;
}

interface SectionGroup {
  title: string;
  icon: React.ElementType;
  sections: SectionInfoWithActive[];
}

const createExtendedSections = (sections: typeof SECTIONS): SectionInfoWithActive[] => {
  return sections.map(section => ({
    ...section,
    isActive: section.totalQuestions > 0
  }));
};

// const INDUSTRIAL_SECTIONS = createExtendedSections(
//   BASE_INDUSTRIAL_SECTIONS
// );

const NON_INDUSTRIAL_SECTIONS = createExtendedSections(
  BASE_NON_INDUSTRIAL_SECTIONS
);

// const LABORATORY_SECTIONS = createExtendedSections(
//   BASE_LABORATORY_SECTIONS
// );

const SECTION_GROUPS: SectionGroup[] = [
  {
    title: 'Непромышленные',
    icon: User,
    sections: NON_INDUSTRIAL_SECTIONS,
  },
  // {
  //   title: 'Промышленные',
  //   icon: Factory,
  //   sections: INDUSTRIAL_SECTIONS,
  // },
  // {
  //   title: 'ЭЛ.ТЕХ. ЛАБОРАТОРИИ',
  //   icon: Gauge,
  //   sections: LABORATORY_SECTIONS,
  // },
];

interface SectionMenuProps {
  currentSection: SectionType;
  onSectionChange: (sectionId: SectionType) => void;
  onClose: () => void;
}

export function SectionMenu({ currentSection, onSectionChange, onClose }: SectionMenuProps) {
  const handleSectionChange = (sectionId: SectionType) => {
    onSectionChange(sectionId);
    onClose();
  };

  return (
    <div className="absolute left-0 mt-1 w-80 bg-white rounded-xl shadow-2xl overflow-hidden z-50 border border-slate-200">
      <div className="max-h-[80vh] overflow-y-auto">
            {SECTION_GROUPS.map((group, groupIndex) => (
              <div key={group.title} className={groupIndex > 0 ? 'border-t border-slate-100' : ''}>
                {/* Заголовок группы */}
                <div className="flex items-center gap-2 px-4 py-2.5 bg-blue-50 border-b border-blue-100">
                  <group.icon className="w-4 h-4 text-blue-600" />
                  <span className="text-xs font-semibold text-blue-700 uppercase tracking-wide">
                    {group.title}
                  </span>
                </div>

                {/* Список разделов */}
                <div className="py-1">
                  {group.sections.map((section) => {
                    const isSelected = currentSection === section.id;
                    const isInactive = !section.isActive;

                    return (
                      <button
                        key={section.id}
                        onClick={() => !isInactive && handleSectionChange(section.id)}
                        disabled={isInactive}
                        className={`
                          w-full text-left px-4 py-3 transition-all duration-200
                          ${isSelected
                            ? 'bg-blue-50 border-l-4 border-blue-500 pl-3'
                            : 'border-l-4 border-transparent pl-4'
                          }
                          ${isInactive
                            ? 'bg-slate-50 text-slate-400 cursor-not-allowed hover:bg-slate-100'
                            : 'text-slate-700 hover:bg-blue-50 hover:text-blue-700 cursor-pointer'
                          }
                        `}
                      >
                        <div className="flex items-center justify-between">
                          <span className={`font-medium text-sm ${isSelected ? 'text-blue-700' : ''}`}>
                            {section.name}
                          </span>
                          {isInactive && (
                            <span className="text-xs px-2 py-0.5 bg-slate-200 text-slate-500 rounded-full">
                              Скоро
                            </span>
                          )}
                        </div>
                        <div className={`text-xs mt-1 ${isSelected ? 'text-blue-600' : 'text-slate-500'}`}>
                          {section.description}
                        </div>
                        {!isInactive && (
                          <div className="text-xs text-slate-400 mt-0.5">
                            Вопросов: {section.totalQuestions} • Билетов: {section.totalTickets}
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
  );
}

export default SectionMenu;
