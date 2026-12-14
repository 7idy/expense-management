import AsyncStorage from '@react-native-async-storage/async-storage';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';
import React, {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  ActivityIndicator,
  Animated,
  BackHandler,
  Easing,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';

type TransactionType = 'expense' | 'income';
type FilterType = 'all' | TransactionType;
type MainTab = 'transactions' | 'budgets' | 'goals' | 'sources';
type BudgetPeriod = 'weekly' | 'monthly' | 'yearly';
const MONEY_SOURCE_TYPES = [
  { type: 'cash', label: 'Tiền mặt', icon: 'cash' },
  { type: 'bank', label: 'Tài khoản', icon: 'bank-outline' },
  { type: 'card', label: 'Thẻ', icon: 'credit-card-outline' },
  { type: 'ewallet', label: 'Ví điện tử', icon: 'wallet-outline' },
  { type: 'other', label: 'Khác', icon: 'dots-horizontal-circle-outline' },
] as const;
type MoneySourceType = typeof MONEY_SOURCE_TYPES[number]['type'];
type MoneySource = {
  id: string;
  name: string;
  type: MoneySourceType;
  openingBalance: number;
};
type BudgetGoal = {
  id: string;
  category: string;
  icon: CategoryIcon;
  amount: number;
  period: BudgetPeriod;
  sourceId?: string;
};
type SavingsGoal = {
  id: string;
  title: string;
  targetAmount: number;
  dueDate: string;
};
const CATEGORY_ICONS = [
  'tag-outline',
  'food-fork-drink',
  'coffee',
  'cart-outline',
  'shopping-outline',
  'car-outline',
  'bus',
  'home-outline',
  'heart-pulse',
  'briefcase-outline',
  'cash-plus',
  'gift-outline',
  'airplane',
  'book-open-variant',
  'paw-outline',
  'gamepad-variant-outline',
  'dots-horizontal-circle-outline',
  'chart-line',
] as const;
type CategoryIcon = typeof CATEGORY_ICONS[number];
type CategoryOption = { name: string; icon: CategoryIcon };
type ThemePalette = { [Key in keyof typeof THEMES.light]: string };
type AppDialog = { title: string; message: string; onConfirm?: () => void; confirmLabel?: string };

type Transaction = {
  id: string;
  title: string;
  category: string;
  icon: keyof typeof MaterialCommunityIcons.glyphMap;
  amount: number;
  type: TransactionType;
  time: string;
  date: string;
  goalId?: string;
  sourceId?: string;
};
const EMPTY_TRANSACTIONS: Transaction[] = [];

const STORAGE_KEY = '@tidy-money/transactions';
const CATEGORY_STORAGE_KEY = '@tidy-money/categories';
const BUDGET_STORAGE_KEY = '@tidy-money/budgets';
const GOAL_STORAGE_KEY = '@tidy-money/goals';
const SOURCE_STORAGE_KEY = '@tidy-money/sources';
const THEME_STORAGE_KEY = '@tidy-money/theme';
const COLORS = {
  blue: '#2878E5',
  deepBlue: '#1763C6',
  green: '#27A878',
  red: '#E46B70',
};
const MONEY_FORMATTER = new Intl.NumberFormat('vi-VN');
const FULL_DATE_FORMATTER = new Intl.DateTimeFormat('vi-VN', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
});
const MONTH_FORMATTER = new Intl.DateTimeFormat('vi-VN', {
  month: 'long',
  year: 'numeric',
});
const SHORT_DATE_FORMATTER = new Intl.DateTimeFormat('vi-VN', {
  day: 'numeric',
  month: 'short',
});
const SHORT_DATE_WITH_YEAR_FORMATTER = new Intl.DateTimeFormat('vi-VN', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
});
const BUDGET_RANGE_DATE_FORMATTER = new Intl.DateTimeFormat('vi-VN', {
  day: 'numeric',
  month: 'short',
});
const GOAL_DUE_DATE_FORMATTER = new Intl.DateTimeFormat('vi-VN', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
});
const THEMES = {
  light: {
    background: '#F5F8FC',
    surface: '#FFFFFF',
    surfaceMuted: '#EAF0F7',
    text: '#172B4D',
    muted: '#8291A8',
    placeholder: '#AAB6C5',
    border: '#E5EBF2',
    rowBorder: '#EDF1F6',
    shadow: '#46627F',
    selectedShadow: '#223A58',
    bottomBorder: '#E8EDF3',
    inactiveNav: '#9AA8BA',
    closeSurface: '#F3F6FA',
    chipSurface: '#F2F5F9',
    cancelSurface: '#F1F4F8',
    modalScrim: 'rgba(17,35,59,0.38)',
    categoryScrim: 'rgba(17,35,59,0.42)',
    expenseSoft: '#FFF0F0',
    expenseBorder: '#F0B4B7',
    incomeSoft: '#EFFAF5',
    incomeBorder: '#A8DCC8',
    primarySoft: '#F7FAFF',
    primaryBorder: '#B9D2F2',
    paleBlue: '#EAF3FF',
    incomeIcon: '#E8F8F1',
  },
  dark: {
    background: '#0D1524',
    surface: '#151F30',
    surfaceMuted: '#202C40',
    text: '#E8EEF7',
    muted: '#9AAAC0',
    placeholder: '#71829B',
    border: '#2A374B',
    rowBorder: '#28354A',
    shadow: '#050A12',
    selectedShadow: '#050A12',
    bottomBorder: '#263348',
    inactiveNav: '#8493A9',
    closeSurface: '#202C40',
    chipSurface: '#202C40',
    cancelSurface: '#202C40',
    modalScrim: 'rgba(0,0,0,0.62)',
    categoryScrim: 'rgba(0,0,0,0.68)',
    expenseSoft: '#39252D',
    expenseBorder: '#74404B',
    incomeSoft: '#1D372F',
    incomeBorder: '#356C58',
    primarySoft: '#1B2D46',
    primaryBorder: '#35547A',
    paleBlue: '#1B2D46',
    incomeIcon: '#1D372F',
  },
} as const;

const defaultCategories: Record<TransactionType, CategoryOption[]> = {
  expense: [
    { name: 'Ăn uống', icon: 'food-fork-drink' },
    { name: 'Di chuyển', icon: 'car-outline' },
    { name: 'Mua sắm', icon: 'shopping-outline' },
    { name: 'Nhà cửa', icon: 'home-outline' },
    { name: 'Sức khỏe', icon: 'heart-pulse' },
    { name: 'Giải trí', icon: 'gamepad-variant-outline' },
    { name: 'Khác', icon: 'dots-horizontal-circle-outline' },
  ],
  income: [
    { name: 'Lương', icon: 'briefcase-outline' },
    { name: 'Thưởng', icon: 'gift-outline' },
    { name: 'Đầu tư', icon: 'chart-line' },
    { name: 'Khác', icon: 'cash-plus' },
  ],
};

function getLocalDate(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function parseLocalDate(value: string) {
  const [year, month, day] = value.split('-').map(Number);
  return new Date(year, month - 1, day);
}

function isValidLocalDate(value: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(value)
    && getLocalDate(parseLocalDate(value)) === value;
}

function getDaysUntilDate(value: string) {
  const dueDate = parseLocalDate(value);
  const today = new Date();
  const dueTime = Date.UTC(dueDate.getFullYear(), dueDate.getMonth(), dueDate.getDate());
  const todayTime = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
  return Math.round((dueTime - todayTime) / 86_400_000);
}

function getDefaultGoalDueDate() {
  const date = new Date();
  date.setDate(date.getDate() + 30);
  return date;
}

function formatMoney(value: number) {
  return `${MONEY_FORMATTER.format(value)} ₫`;
}

function formatDateLabel(date: Date) {
  return FULL_DATE_FORMATTER.format(date);
}

function getBudgetCycle(period: BudgetPeriod, date = new Date()) {
  let start: Date;
  let end: Date;

  if (period === 'weekly') {
    const mondayOffset = (date.getDay() + 6) % 7;
    start = new Date(date.getFullYear(), date.getMonth(), date.getDate() - mondayOffset);
    end = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 6);
  } else if (period === 'yearly') {
    start = new Date(date.getFullYear(), 0, 1);
    end = new Date(date.getFullYear(), 11, 31);
  } else {
    start = new Date(date.getFullYear(), date.getMonth(), 1);
    end = new Date(date.getFullYear(), date.getMonth() + 1, 0);
  }

  return { start, end };
}

function formatBudgetCycle(period: BudgetPeriod, date = new Date()) {
  if (period === 'monthly') return MONTH_FORMATTER.format(date);
  if (period === 'yearly') return `Năm ${date.getFullYear()}`;

  const { start, end } = getBudgetCycle(period, date);
  return `${BUDGET_RANGE_DATE_FORMATTER.format(start)} – ${BUDGET_RANGE_DATE_FORMATTER.format(end)}`;
}

type TransactionHistoryProps = {
  isLoading: boolean;
  transactions: Transaction[];
  goalNames: Record<string, string>;
  sourceNames: Record<string, string>;
  onEdit: (transaction: Transaction) => void;
  onLongPressDelete: (transaction: Transaction) => void;
  styles: ReturnType<typeof createStyles>;
};

const TransactionHistory = React.memo(function TransactionHistory({
  isLoading,
  transactions,
  goalNames,
  sourceNames,
  onEdit,
  onLongPressDelete,
  styles,
}: TransactionHistoryProps) {
  if (isLoading) {
    return (
      <View style={styles.loadingState}>
        <ActivityIndicator color={COLORS.blue} />
        <Text style={styles.emptyCaption}>Đang tải giao dịch...</Text>
      </View>
    );
  }

  if (transactions.length === 0) {
    return (
      <View style={styles.emptyState}>
        <View style={styles.emptyIcon}>
          <MaterialCommunityIcons name="receipt-text-outline" size={27} color={COLORS.blue} />
        </View>
        <Text style={styles.emptyTitle}>Chưa có giao dịch nào</Text>
        <Text style={styles.emptyCaption}>Thêm khoản thu hoặc chi đầu tiên của bạn nhé.</Text>
      </View>
    );
  }

  return (
    <View style={styles.transactionList}>
      {transactions.map((transaction, index) => (
        <Pressable
          key={transaction.id}
          onPress={() => onEdit(transaction)}
          onLongPress={() => onLongPressDelete(transaction)}
          delayLongPress={450}
          style={({ pressed }) => [
            styles.transactionRow,
            index === transactions.length - 1 && styles.transactionRowLast,
            pressed && styles.pressFeedback,
          ]}
          accessibilityRole="button"
          accessibilityLabel={`Sửa giao dịch ${transaction.title}`}
          accessibilityHint="Chạm để sửa giao dịch, nhấn giữ để xóa."
        >
          <View style={[
            styles.transactionIcon,
            transaction.type === 'income' ? styles.incomeIcon : styles.expenseIcon,
          ]}>
            <MaterialCommunityIcons
              name={transaction.icon}
              size={21}
              color={transaction.type === 'income' ? COLORS.green : COLORS.red}
            />
          </View>
          <View style={styles.transactionInfo}>
            <Text style={styles.transactionTitle} numberOfLines={1}>{transaction.title}</Text>
            <Text style={styles.transactionMeta} numberOfLines={1}>
              {transaction.category} · {transaction.time}
              {transaction.sourceId && sourceNames[transaction.sourceId]
                ? ` · ${sourceNames[transaction.sourceId]}`
                : ''}
              {transaction.goalId && goalNames[transaction.goalId]
                ? ` · ${goalNames[transaction.goalId]} · ${
                  transaction.type === 'income' ? 'cộng' : 'trừ'
                } ${formatMoney(transaction.amount)}`
                : ''}
            </Text>
          </View>
          <Text style={[
            styles.transactionAmount,
            transaction.type === 'income' ? styles.incomeText : styles.expenseText,
          ]}>
            {transaction.type === 'income' ? '+' : '−'}{formatMoney(transaction.amount)}
          </Text>
        </Pressable>
      ))}
    </View>
  );
});

type DatePickerModalHandle = {
  open: () => void;
  close: () => void;
  isOpen: () => boolean;
};
type DatePickerModalProps = {
  selectedDate: Date;
  onSelectDate: (date: Date) => void;
  palette: ThemePalette;
  styles: ReturnType<typeof createStyles>;
  allowFutureDates?: boolean;
};

type CalendarGridProps = {
  days: Date[];
  selectedDateKey: string;
  todayKey: string;
  month: number;
  year: number;
  allowFutureDates: boolean;
  onSelectDate: (date: Date) => void;
  styles: ReturnType<typeof createStyles>;
};

const CalendarGrid = React.memo(function CalendarGrid({
  days,
  selectedDateKey,
  todayKey,
  month,
  year,
  allowFutureDates,
  onSelectDate,
  styles,
}: CalendarGridProps) {
  return (
    <View style={styles.calendarGrid}>
      {['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'].map((weekday) => (
        <View key={weekday} style={styles.calendarCell}>
          <Text style={styles.calendarWeekday}>{weekday}</Text>
        </View>
      ))}
      {days.map((date) => {
        const dateKey = getLocalDate(date);
        const isSelected = dateKey === selectedDateKey;
        const isInDisplayedMonth = date.getMonth() === month && date.getFullYear() === year;
        const isFutureDate = !allowFutureDates && dateKey > todayKey;
        return (
          <Pressable
            key={dateKey}
            onPress={() => onSelectDate(date)}
            disabled={isFutureDate}
            style={({ pressed }) => [
              styles.calendarCell,
              styles.calendarDay,
              isSelected && styles.calendarDaySelected,
              pressed && !isFutureDate && styles.pressFeedback,
            ]}
            accessibilityRole="button"
            accessibilityLabel={formatDateLabel(date)}
            accessibilityState={{ selected: isSelected, disabled: isFutureDate }}
          >
            <Text style={[
              styles.calendarDayText,
              !isInDisplayedMonth && styles.calendarDayTextOutside,
              isFutureDate && styles.calendarDayTextDisabled,
              isSelected && styles.calendarDayTextSelected,
            ]}>
              {date.getDate()}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
});

const DatePickerModal = forwardRef<DatePickerModalHandle, DatePickerModalProps>(
  function DatePickerModal({
    selectedDate,
    onSelectDate,
    palette,
    styles,
    allowFutureDates = false,
  }, ref) {
    const [isVisible, setIsVisible] = useState(false);
    const [calendarMonth, setCalendarMonth] = useState(
      () => new Date(selectedDate.getFullYear(), selectedDate.getMonth(), 1),
    );
    const [progress] = useState(() => new Animated.Value(0));

    const open = useCallback(() => {
      setCalendarMonth((currentMonth) => (
        currentMonth.getFullYear() === selectedDate.getFullYear()
        && currentMonth.getMonth() === selectedDate.getMonth()
          ? currentMonth
          : new Date(selectedDate.getFullYear(), selectedDate.getMonth(), 1)
      ));
      setIsVisible(true);
    }, [selectedDate]);

    useEffect(() => {
      if (isVisible) {
        progress.setValue(0);
        Animated.timing(progress, {
          toValue: 1,
          duration: 230,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }).start();
      }
    }, [isVisible, progress]);

    const close = useCallback((onClosed?: () => void) => {
      Animated.timing(progress, {
        toValue: 0,
        duration: 120,
        easing: Easing.in(Easing.quad),
        useNativeDriver: true,
      }).start(({ finished }) => {
        if (finished) {
          setIsVisible(false);
          onClosed?.();
        }
      });
    }, [progress]);

    useImperativeHandle(ref, () => ({
      open,
      close: () => close(),
      isOpen: () => isVisible,
    }), [close, isVisible, open]);

    useEffect(() => {
      if (!isVisible || Platform.OS !== 'android') return undefined;
      const backSubscription = BackHandler.addEventListener('hardwareBackPress', () => {
        close();
        return true;
      });
      return () => backSubscription.remove();
    }, [close, isVisible]);

    const selectDate = useCallback((date: Date) => {
      if (!allowFutureDates && getLocalDate(date) > getLocalDate()) return;
      close(() => onSelectDate(date));
    }, [allowFutureDates, close, onSelectDate]);

    const calendarDays = useMemo(() => {
      const firstDay = new Date(calendarMonth.getFullYear(), calendarMonth.getMonth(), 1);
      const mondayOffset = (firstDay.getDay() + 6) % 7;
      const gridStart = new Date(
        firstDay.getFullYear(),
        firstDay.getMonth(),
        1 - mondayOffset,
      );
      return Array.from({ length: 42 }, (_, index) => {
        const date = new Date(gridStart);
        date.setDate(gridStart.getDate() + index);
        return date;
      });
    }, [calendarMonth]);
    const today = new Date();
    const canGoToNextMonth = allowFutureDates
      || calendarMonth.getFullYear() < today.getFullYear()
      || (
        calendarMonth.getFullYear() === today.getFullYear()
        && calendarMonth.getMonth() < today.getMonth()
      );

    return (
      <View
        style={styles.dateModalOverlay}
        pointerEvents={isVisible ? 'auto' : 'none'}
        accessibilityElementsHidden={!isVisible}
        importantForAccessibility={isVisible ? 'auto' : 'no-hide-descendants'}
      >
          <Animated.View
            pointerEvents="none"
            style={[styles.dateModalScrim, { opacity: progress }]}
          />
          <Pressable
            style={styles.scrimDismiss}
            onPress={() => close()}
            accessibilityRole="button"
            accessibilityLabel="Đóng chọn ngày"
          />
          <Animated.View style={[
            styles.dateModal,
            {
              opacity: progress,
              transform: [{
                scale: progress.interpolate({
                  inputRange: [0, 1],
                  outputRange: [0.96, 1],
                }),
              }],
            },
          ]}>
            <View style={styles.categoryModalHeader}>
              <View>
                <Text style={styles.categoryModalTitle}>Chọn ngày</Text>
                <Text style={styles.categoryModalSubtitle}>
                  Chọn một ngày để xem lịch sử.
                </Text>
              </View>
              <Pressable
                onPress={() => close()}
                style={({ pressed }) => [styles.closeButton, pressed && styles.pressFeedback]}
                accessibilityRole="button"
                accessibilityLabel="Đóng"
              >
                <MaterialCommunityIcons name="close" size={20} color={palette.muted} />
              </Pressable>
            </View>
            <View style={styles.calendarHeader}>
              <Pressable
                onPress={() => setCalendarMonth(
                  new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() - 1, 1),
                )}
                style={({ pressed }) => [styles.calendarMonthButton, pressed && styles.pressFeedback]}
                accessibilityRole="button"
                accessibilityLabel="Tháng trước"
              >
                <MaterialCommunityIcons name="chevron-left" size={22} color={palette.text} />
              </Pressable>
              <Text style={styles.calendarMonthTitle}>
                {MONTH_FORMATTER.format(calendarMonth)}
              </Text>
              <Pressable
                onPress={() => setCalendarMonth(
                  new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() + 1, 1),
                )}
                disabled={!canGoToNextMonth}
                style={({ pressed }) => [
                  styles.calendarMonthButton,
                  !canGoToNextMonth && styles.calendarMonthButtonDisabled,
                  pressed && canGoToNextMonth && styles.pressFeedback,
                ]}
                accessibilityRole="button"
                accessibilityLabel="Tháng sau"
                accessibilityState={{ disabled: !canGoToNextMonth }}
              >
                <MaterialCommunityIcons
                  name="chevron-right"
                  size={22}
                  color={canGoToNextMonth ? palette.text : palette.placeholder}
                />
              </Pressable>
            </View>
            <CalendarGrid
              days={calendarDays}
              selectedDateKey={getLocalDate(selectedDate)}
              todayKey={getLocalDate(today)}
              month={calendarMonth.getMonth()}
              year={calendarMonth.getFullYear()}
              allowFutureDates={allowFutureDates}
              onSelectDate={selectDate}
              styles={styles}
            />
          </Animated.View>
      </View>
    );
  },
);

function AppContent() {
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<MainTab>('transactions');
  const pendingTabRef = useRef<MainTab>('transactions');
  const [budgets, setBudgets] = useState<BudgetGoal[]>([]);
  const [isBudgetLoading, setIsBudgetLoading] = useState(true);
  const [isBudgetModalVisible, setIsBudgetModalVisible] = useState(false);
  const [editingBudgetId, setEditingBudgetId] = useState<string | null>(null);
  const [budgetCategory, setBudgetCategory] = useState(defaultCategories.expense[0].name);
  const [budgetAmount, setBudgetAmount] = useState('');
  const [budgetPeriod, setBudgetPeriod] = useState<BudgetPeriod>('monthly');
  const [budgetSourceId, setBudgetSourceId] = useState<string | null>(null);
  const [goals, setGoals] = useState<SavingsGoal[]>([]);
  const [isGoalsLoading, setIsGoalsLoading] = useState(true);
  const [isGoalModalVisible, setIsGoalModalVisible] = useState(false);
  const [editingGoalId, setEditingGoalId] = useState<string | null>(null);
  const [goalTitle, setGoalTitle] = useState('');
  const [goalTargetAmount, setGoalTargetAmount] = useState('');
  const [goalDueDate, setGoalDueDate] = useState(getDefaultGoalDueDate);
  const goalDatePickerRef = useRef<DatePickerModalHandle>(null);
  const [filter, setFilter] = useState<FilterType>('all');
  const [selectedDate, setSelectedDate] = useState(() => new Date());
  const datePickerRef = useRef<DatePickerModalHandle>(null);
  const [isAddVisible, setIsAddVisible] = useState(false);
  const [dialog, setDialog] = useState<AppDialog | null>(null);
  const [editingTransactionId, setEditingTransactionId] = useState<string | null>(null);
  const [transactionType, setTransactionType] = useState<TransactionType>('expense');
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [linkedGoalId, setLinkedGoalId] = useState<string | null>(null);
  const [selectedSourceId, setSelectedSourceId] = useState<string | null>(null);
  const [sources, setSources] = useState<MoneySource[]>([]);
  const [isSourcesLoading, setIsSourcesLoading] = useState(true);
  const [isSourceModalVisible, setIsSourceModalVisible] = useState(false);
  const [editingSourceId, setEditingSourceId] = useState<string | null>(null);
  const [sourceName, setSourceName] = useState('Tiền mặt');
  const [sourceType, setSourceType] = useState<MoneySourceType>('cash');
  const [sourceOpeningBalance, setSourceOpeningBalance] = useState('0');
  const [category, setCategory] = useState(defaultCategories.expense[0].name);
  const [customCategories, setCustomCategories] = useState<Record<TransactionType, CategoryOption[]>>({
    expense: [],
    income: [],
  });
  const [isCreatingCategory, setIsCreatingCategory] = useState(false);
  const [categoryDraft, setCategoryDraft] = useState('');
  const [categoryIcon, setCategoryIcon] = useState<CategoryIcon>('tag-outline');
  const [isDarkMode, setIsDarkMode] = useState(false);
  const palette: ThemePalette = isDarkMode ? THEMES.dark : THEMES.light;
  const styles = useMemo(() => createStyles(palette), [palette]);
  const [screenProgress] = useState(() => new Animated.Value(0));
  const [tabProgress] = useState(() => new Animated.Value(1));
  const [listProgress] = useState(() => new Animated.Value(1));
  const [categoryProgress] = useState(() => new Animated.Value(0));
  const [transactionProgress] = useState(() => new Animated.Value(0));
  const [sourceProgress] = useState(() => new Animated.Value(0));
  const [budgetProgress] = useState(() => new Animated.Value(0));
  const [goalProgress] = useState(() => new Animated.Value(0));
  const [dialogProgress] = useState(() => new Animated.Value(0));
  const [themeIconScale] = useState(() => new Animated.Value(1));

  const availableCategories = useMemo(
    () => ({
      expense: [...defaultCategories.expense, ...customCategories.expense],
      income: [...defaultCategories.income, ...customCategories.income],
    }),
    [customCategories],
  );

  useEffect(() => {
    let isMounted = true;

    async function loadTransactions() {
      try {
        const saved = await AsyncStorage.getItem(STORAGE_KEY);
        const savedCategories = await AsyncStorage.getItem(CATEGORY_STORAGE_KEY);
        const loadedTransactions = saved ? JSON.parse(saved) as Transaction[] : [];
        if (
          !Array.isArray(loadedTransactions)
          || loadedTransactions.some((transaction) => !transaction
            || (transaction.goalId !== undefined && typeof transaction.goalId !== 'string')
            || (transaction.sourceId !== undefined && typeof transaction.sourceId !== 'string'))
        ) {
          throw new Error('Dữ liệu giao dịch không đúng định dạng.');
        }
        const loadedCategories = savedCategories
          ? JSON.parse(savedCategories) as Record<TransactionType, CategoryOption[]>
          : { expense: [], income: [] };
        if (
          !loadedCategories
          || !Array.isArray(loadedCategories.expense)
          || !Array.isArray(loadedCategories.income)
          || [...loadedCategories.expense, ...loadedCategories.income].some(
            (item) => !item
              || typeof item.name !== 'string'
              || !CATEGORY_ICONS.includes(item.icon),
          )
        ) {
          throw new Error('Dữ liệu danh mục không đúng định dạng.');
        }
        if (isMounted) {
          setTransactions(loadedTransactions);
          setCustomCategories(loadedCategories);
        }
      } catch (error) {
        console.error('Không thể tải lịch sử giao dịch:', error);
        if (isMounted) {
          showAppDialog('Không thể tải dữ liệu', 'Lịch sử giao dịch chưa thể được mở. Vui lòng thử lại.');
        }
      } finally {
        if (isMounted) setIsLoading(false);
      }
    }

    loadTransactions();
    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    let isMounted = true;
    async function loadSources() {
      try {
        const savedSources = await AsyncStorage.getItem(SOURCE_STORAGE_KEY);
        if (!savedSources) return;
        const loadedSources = JSON.parse(savedSources) as MoneySource[];
        if (
          !Array.isArray(loadedSources)
          || loadedSources.some((source) => !source
            || typeof source.id !== 'string'
            || typeof source.name !== 'string'
            || !source.name.trim()
            || !MONEY_SOURCE_TYPES.some(({ type }) => type === source.type)
            || !Number.isFinite(source.openingBalance)
            || source.openingBalance < 0)
        ) {
          throw new Error('Dữ liệu nguồn tiền không đúng định dạng.');
        }
        if (isMounted) setSources(loadedSources);
      } catch (error) {
        console.error('Không thể tải nguồn tiền:', error);
        if (isMounted) {
          showAppDialog('Không thể tải nguồn tiền', 'Nguồn tiền chưa thể được mở. Vui lòng thử lại.');
        }
      } finally {
        if (isMounted) setIsSourcesLoading(false);
      }
    }

    loadSources();
    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    let isMounted = true;
    AsyncStorage.getItem(THEME_STORAGE_KEY).then((savedTheme) => {
      if (isMounted && (savedTheme === 'dark' || savedTheme === 'light')) {
        setIsDarkMode(savedTheme === 'dark');
      }
    }).catch((error: unknown) => {
      console.error('Không thể tải tùy chọn giao diện:', error);
    });
    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    let isMounted = true;
    async function loadBudgets() {
      try {
        const savedBudgets = await AsyncStorage.getItem(BUDGET_STORAGE_KEY);
        if (!savedBudgets) return;
        const loadedBudgets = JSON.parse(savedBudgets) as BudgetGoal[];
        if (
          !Array.isArray(loadedBudgets)
          || loadedBudgets.some((budget) => !budget
            || typeof budget.id !== 'string'
            || typeof budget.category !== 'string'
            || !CATEGORY_ICONS.includes(budget.icon)
            || !Number.isFinite(budget.amount)
            || budget.amount <= 0
            || (budget.sourceId !== undefined && typeof budget.sourceId !== 'string')
            || !['weekly', 'monthly', 'yearly'].includes(budget.period))
        ) {
          throw new Error('Dữ liệu ngân sách không đúng định dạng.');
        }
        if (isMounted) setBudgets(loadedBudgets);
      } catch (error) {
        console.error('Không thể tải ngân sách:', error);
        if (isMounted) {
          showAppDialog('Không thể tải ngân sách', 'Ngân sách chưa thể được mở. Vui lòng thử lại.');
        }
      } finally {
        if (isMounted) setIsBudgetLoading(false);
      }
    }

    loadBudgets();
    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    let isMounted = true;
    async function loadGoals() {
      try {
        const savedGoals = await AsyncStorage.getItem(GOAL_STORAGE_KEY);
        if (!savedGoals) return;
        const loadedGoals = JSON.parse(savedGoals) as SavingsGoal[];
        if (
          !Array.isArray(loadedGoals)
          || loadedGoals.some((goal) => !goal
            || typeof goal.id !== 'string'
            || typeof goal.title !== 'string'
            || !goal.title.trim()
            || !Number.isFinite(goal.targetAmount)
            || goal.targetAmount <= 0
            || typeof goal.dueDate !== 'string'
            || !isValidLocalDate(goal.dueDate))
        ) {
          throw new Error('Dữ liệu mục tiêu không đúng định dạng.');
        }
        const normalizedGoals = loadedGoals.map((goal): SavingsGoal => ({
          id: goal.id,
          title: goal.title,
          targetAmount: goal.targetAmount,
          dueDate: goal.dueDate,
        }));
        if (isMounted) setGoals(normalizedGoals);
      } catch (error) {
        console.error('Không thể tải mục tiêu:', error);
        if (isMounted) {
          showAppDialog('Không thể tải mục tiêu', 'Mục tiêu chưa thể được mở. Vui lòng thử lại.');
        }
      } finally {
        if (isMounted) setIsGoalsLoading(false);
      }
    }

    loadGoals();
    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    Animated.timing(screenProgress, {
      toValue: 1,
      duration: 520,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [screenProgress]);

  useEffect(() => {
    listProgress.setValue(0);
    Animated.timing(listProgress, {
      toValue: 1,
      duration: 240,
      easing: Easing.out(Easing.quad),
      useNativeDriver: true,
    }).start();
  }, [filter, listProgress, transactions]);

  useEffect(() => {
    if (isAddVisible) {
      transactionProgress.setValue(0);
      Animated.timing(transactionProgress, {
        toValue: 1,
        duration: 300,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }).start();
    }
  }, [isAddVisible, transactionProgress]);

  useEffect(() => {
    if (!isAddVisible || Platform.OS !== 'android') return undefined;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      const progress = isCreatingCategory ? categoryProgress : transactionProgress;
      Animated.timing(progress, {
        toValue: 0,
        duration: 150,
        easing: Easing.in(Easing.quad),
        useNativeDriver: true,
      }).start(({ finished }) => {
        if (!finished) return;
        if (isCreatingCategory) {
          setIsCreatingCategory(false);
        } else {
          setIsAddVisible(false);
          setEditingTransactionId(null);
        }
      });
      return true;
    });
    return () => subscription.remove();
  }, [categoryProgress, isAddVisible, isCreatingCategory, transactionProgress]);

  useEffect(() => {
    if (isSourceModalVisible) {
      sourceProgress.setValue(0);
      Animated.timing(sourceProgress, {
        toValue: 1,
        duration: 260,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }).start();
    }
  }, [isSourceModalVisible, sourceProgress]);

  useEffect(() => {
    if (!isSourceModalVisible || Platform.OS !== 'android') return undefined;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      Animated.timing(sourceProgress, {
        toValue: 0,
        duration: 140,
        easing: Easing.in(Easing.quad),
        useNativeDriver: true,
      }).start(({ finished }) => {
        if (!finished) return;
        setIsSourceModalVisible(false);
        setEditingSourceId(null);
      });
      return true;
    });
    return () => subscription.remove();
  }, [isSourceModalVisible, sourceProgress]);

  useEffect(() => {
    if (isBudgetModalVisible) {
      budgetProgress.setValue(0);
      Animated.timing(budgetProgress, {
        toValue: 1,
        duration: 280,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }).start();
    }
  }, [budgetProgress, isBudgetModalVisible]);

  useEffect(() => {
    if (isGoalModalVisible) {
      goalProgress.setValue(0);
      Animated.timing(goalProgress, {
        toValue: 1,
        duration: 280,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }).start();
    }
  }, [goalProgress, isGoalModalVisible]);

  useEffect(() => {
    if (dialog) {
      dialogProgress.setValue(0);
      Animated.timing(dialogProgress, {
        toValue: 1,
        duration: 210,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }).start();
    }
  }, [dialog, dialogProgress]);

  useEffect(() => {
    if (isCreatingCategory) {
      categoryProgress.setValue(0);
      Animated.timing(categoryProgress, {
        toValue: 1,
        duration: 220,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }).start();
    }
  }, [categoryProgress, isCreatingCategory]);

  async function toggleTheme() {
    const nextTheme = isDarkMode ? 'light' : 'dark';
    try {
      await AsyncStorage.setItem(THEME_STORAGE_KEY, nextTheme);
      setIsDarkMode(nextTheme === 'dark');
      Animated.sequence([
        Animated.timing(themeIconScale, {
          toValue: 0.65,
          duration: 90,
          useNativeDriver: true,
        }),
        Animated.spring(themeIconScale, {
          toValue: 1,
          speed: 20,
          bounciness: 8,
          useNativeDriver: true,
        }),
      ]).start();
    } catch (error) {
      console.error('Không thể lưu tùy chọn giao diện:', error);
      showAppDialog('Chưa đổi được giao diện', 'Vui lòng thử lại.');
    }
  }

  function showAppDialog(title: string, message: string) {
    setDialog({ title, message });
  }

  function closeDialog(afterClose?: () => void) {
    Animated.timing(dialogProgress, {
      toValue: 0,
      duration: 140,
      easing: Easing.in(Easing.quad),
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (!finished) return;
      setDialog(null);
      afterClose?.();
    });
  }

  const closeAddForm = useCallback(() => {
    Animated.timing(transactionProgress, {
      toValue: 0,
      duration: 180,
      easing: Easing.in(Easing.quad),
      useNativeDriver: true,
    }).start(() => {
      setIsAddVisible(false);
      setEditingTransactionId(null);
    });
  }, [transactionProgress]);

  function openSourceModal(source?: MoneySource) {
    setEditingSourceId(source?.id ?? null);
    setSourceName(source?.name ?? 'Tiền mặt');
    setSourceType(source?.type ?? 'cash');
    setSourceOpeningBalance(source ? String(source.openingBalance) : '0');
    sourceProgress.setValue(0);
    setIsSourceModalVisible(true);
  }

  function closeSourceModal() {
    Animated.timing(sourceProgress, {
      toValue: 0,
      duration: 150,
      easing: Easing.in(Easing.quad),
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (!finished) return;
      setIsSourceModalVisible(false);
      setEditingSourceId(null);
    });
  }

  async function saveSource() {
    const name = sourceName.trim();
    const openingBalance = Number(sourceOpeningBalance.replace(/[^\d]/g, '') || '0');
    if (!name) {
      showAppDialog('Chưa có tên nguồn tiền', 'Nhập tên cho nguồn tiền này nhé.');
      return;
    }
    if (!Number.isFinite(openingBalance) || openingBalance < 0) {
      showAppDialog('Số dư ban đầu chưa hợp lệ', 'Số dư ban đầu không thể nhỏ hơn 0.');
      return;
    }
    if (sources.some((source) => source.id !== editingSourceId
      && source.name.toLocaleLowerCase() === name.toLocaleLowerCase())) {
      showAppDialog('Tên nguồn tiền đã tồn tại', 'Hãy chọn một tên khác cho nguồn tiền.');
      return;
    }

    const updatedSource: MoneySource = {
      id: editingSourceId ?? `${Date.now()}`,
      name,
      type: sourceType,
      openingBalance,
    };
    const updatedSources = editingSourceId
      ? sources.map((source) => source.id === editingSourceId ? updatedSource : source)
      : [...sources, updatedSource];

    try {
      await AsyncStorage.setItem(SOURCE_STORAGE_KEY, JSON.stringify(updatedSources));
      setSources(updatedSources);
      if (isAddVisible && !editingSourceId) setSelectedSourceId(updatedSource.id);
      closeSourceModal();
    } catch (error) {
      console.error('Không thể lưu nguồn tiền:', error);
      showAppDialog('Chưa lưu được nguồn tiền', 'Vui lòng thử lưu lại một lần nữa.');
    }
  }

  async function deleteSource(sourceId: string) {
    if (transactions.some((transaction) => transaction.sourceId === sourceId)
      || budgets.some((budget) => budget.sourceId === sourceId)) {
      showAppDialog(
        'Nguồn tiền đang được sử dụng',
        'Hãy gỡ nguồn tiền khỏi các giao dịch và ngân sách trước khi xóa.',
      );
      return;
    }

    const updatedSources = sources.filter((source) => source.id !== sourceId);
    try {
      await AsyncStorage.setItem(SOURCE_STORAGE_KEY, JSON.stringify(updatedSources));
      setSources(updatedSources);
      if (selectedSourceId === sourceId) setSelectedSourceId(null);
      if (budgetSourceId === sourceId) setBudgetSourceId(null);
    } catch (error) {
      console.error('Không thể xóa nguồn tiền:', error);
      showAppDialog('Chưa xóa được nguồn tiền', 'Vui lòng thử xóa lại một lần nữa.');
    }
  }

  function confirmDeleteSource(source: MoneySource) {
    if (transactions.some((transaction) => transaction.sourceId === source.id)
      || budgets.some((budget) => budget.sourceId === source.id)) {
      showAppDialog(
        'Nguồn tiền đang được sử dụng',
        'Hãy gỡ nguồn tiền khỏi các giao dịch và ngân sách trước khi xóa.',
      );
      return;
    }
    setDialog({
      title: 'Xóa nguồn tiền?',
      message: `Bạn có chắc muốn xóa “${source.name}” không?`,
      confirmLabel: 'Xóa nguồn tiền',
      onConfirm: () => {
        void deleteSource(source.id);
      },
    });
  }

  function openBudgetModal(budget?: BudgetGoal) {
    setEditingBudgetId(budget?.id ?? null);
    setBudgetCategory(budget?.category ?? availableCategories.expense[0].name);
    setBudgetAmount(budget ? String(budget.amount) : '');
    setBudgetPeriod(budget?.period ?? 'monthly');
    setBudgetSourceId(budget?.sourceId ?? null);
    budgetProgress.setValue(0);
    setIsBudgetModalVisible(true);
  }

  function closeBudgetModal() {
    Animated.timing(budgetProgress, {
      toValue: 0,
      duration: 150,
      easing: Easing.in(Easing.quad),
      useNativeDriver: true,
    }).start(() => setIsBudgetModalVisible(false));
  }

  async function saveBudget() {
    const parsedAmount = Number(budgetAmount.replace(/[^\d]/g, ''));
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      showAppDialog('Số tiền chưa hợp lệ', 'Nhập số tiền ngân sách lớn hơn 0 nhé.');
      return;
    }

    const selectedCategory = availableCategories.expense.find(
      (item) => item.name === budgetCategory,
    );
    if (!selectedCategory) {
      showAppDialog('Danh mục không hợp lệ', 'Chọn một danh mục chi tiêu có sẵn nhé.');
      return;
    }

    if (budgetSourceId && !sources.some((source) => source.id === budgetSourceId)) {
      showAppDialog('Nguồn tiền không hợp lệ', 'Chọn lại nguồn tiền cần áp dụng cho ngân sách.');
      return;
    }

    if (budgets.some((budget) => budget.id !== editingBudgetId
      && budget.category === budgetCategory
      && budget.period === budgetPeriod
      && (budget.sourceId ?? null) === budgetSourceId)) {
      showAppDialog('Ngân sách đã tồn tại', 'Danh mục này đã có ngân sách trong kỳ đã chọn.');
      return;
    }

    const updatedBudget: BudgetGoal = {
      id: editingBudgetId ?? `${Date.now()}`,
      category: selectedCategory.name,
      icon: selectedCategory.icon,
      amount: parsedAmount,
      period: budgetPeriod,
      ...(budgetSourceId ? { sourceId: budgetSourceId } : {}),
    };
    const updatedBudgets = editingBudgetId
      ? budgets.map((budget) => budget.id === editingBudgetId ? updatedBudget : budget)
      : [...budgets, updatedBudget];

    try {
      await AsyncStorage.setItem(BUDGET_STORAGE_KEY, JSON.stringify(updatedBudgets));
      setBudgets(updatedBudgets);
      closeBudgetModal();
    } catch (error) {
      console.error('Không thể lưu ngân sách:', error);
      showAppDialog('Chưa lưu được ngân sách', 'Vui lòng thử lưu lại một lần nữa.');
    }
  }

  function openGoalModal(goal?: SavingsGoal) {
    setEditingGoalId(goal?.id ?? null);
    setGoalTitle(goal?.title ?? '');
    setGoalTargetAmount(goal ? String(goal.targetAmount) : '');
    setGoalDueDate(goal ? parseLocalDate(goal.dueDate) : getDefaultGoalDueDate());
    goalProgress.setValue(0);
    setIsGoalModalVisible(true);
  }

  function closeGoalModal() {
    Animated.timing(goalProgress, {
      toValue: 0,
      duration: 150,
      easing: Easing.in(Easing.quad),
      useNativeDriver: true,
    }).start(() => setIsGoalModalVisible(false));
  }

  function navigateToTab(tab: MainTab) {
    if (pendingTabRef.current === tab) return;

    pendingTabRef.current = tab;
    tabProgress.stopAnimation();
    Animated.timing(tabProgress, {
      toValue: 0,
      duration: 120,
      easing: Easing.in(Easing.quad),
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (!finished) return;
      setActiveTab(tab);
      tabProgress.setValue(0);
      Animated.timing(tabProgress, {
        toValue: 1,
        duration: 220,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }).start();
    });
  }

  async function saveGoal() {
    const title = goalTitle.trim();
    const parsedTargetAmount = Number(goalTargetAmount.replace(/[^\d]/g, ''));
    if (!title) {
      showAppDialog('Thiếu tên mục tiêu', 'Nhập tên mục tiêu bạn muốn đạt được nhé.');
      return;
    }
    if (!Number.isFinite(parsedTargetAmount) || parsedTargetAmount <= 0) {
      showAppDialog('Số tiền mục tiêu chưa hợp lệ', 'Nhập số tiền cần đạt lớn hơn 0 nhé.');
      return;
    }

    const updatedGoal: SavingsGoal = {
      id: editingGoalId ?? `${Date.now()}`,
      title,
      targetAmount: parsedTargetAmount,
      dueDate: getLocalDate(goalDueDate),
    };
    const updatedGoals = editingGoalId
      ? goals.map((goal) => goal.id === editingGoalId ? updatedGoal : goal)
      : [...goals, updatedGoal];

    try {
      await AsyncStorage.setItem(GOAL_STORAGE_KEY, JSON.stringify(updatedGoals));
      setGoals(updatedGoals);
      closeGoalModal();
    } catch (error) {
      console.error('Không thể lưu mục tiêu:', error);
      showAppDialog('Chưa lưu được mục tiêu', 'Vui lòng thử lưu lại một lần nữa.');
    }
  }

  function closeCategoryModal() {
    Animated.timing(categoryProgress, {
      toValue: 0,
      duration: 150,
      easing: Easing.in(Easing.quad),
      useNativeDriver: true,
    }).start(() => setIsCreatingCategory(false));
  }

  const transactionsByDate = useMemo(() => {
    const grouped: Record<string, Transaction[]> = {};
    for (const transaction of transactions) {
      if (!grouped[transaction.date]) grouped[transaction.date] = [];
      grouped[transaction.date].push(transaction);
    }
    for (const dayTransactions of Object.values(grouped)) {
      dayTransactions.sort((a, b) => b.time.localeCompare(a.time));
    }
    return grouped;
  }, [transactions]);
  const selectedDateTransactions = transactionsByDate[getLocalDate(selectedDate)] ?? EMPTY_TRANSACTIONS;
  const visibleTransactions = useMemo(() => {
    return filter === 'all'
      ? selectedDateTransactions
      : selectedDateTransactions.filter((transaction) => transaction.type === filter);
  }, [filter, selectedDateTransactions]);
  const totals = useMemo(() => {
    return selectedDateTransactions.reduce(
      (result, transaction) => {
        result[transaction.type] += transaction.amount;
        return result;
      },
      { income: 0, expense: 0 },
    );
  }, [selectedDateTransactions]);
  const sourceNames = useMemo(() => sources.reduce<Record<string, string>>((result, source) => {
    result[source.id] = source.name;
    return result;
  }, {}), [sources]);
  const sourceCards = useMemo(() => sources.map((source) => {
    const balanceChange = transactions.reduce((total, transaction) => {
      if (transaction.sourceId !== source.id) return total;
      return total + (transaction.type === 'income' ? transaction.amount : -transaction.amount);
    }, 0);
    return {
      source,
      balance: source.openingBalance + balanceChange,
      transactionCount: transactions.filter((transaction) => transaction.sourceId === source.id).length,
    };
  }), [sources, transactions]);
  const totalSourceBalance = sourceCards.reduce((total, item) => total + item.balance, 0);
  const budgetCards = useMemo(() => budgets.map((budget) => {
    const { start, end } = getBudgetCycle(budget.period);
    const startKey = getLocalDate(start);
    const endKey = getLocalDate(end);
    const spent = transactions.reduce((total, transaction) => (
      transaction.type === 'expense'
      && transaction.category === budget.category
      && (!budget.sourceId || transaction.sourceId === budget.sourceId)
      && transaction.date >= startKey
      && transaction.date <= endKey
        ? total + transaction.amount
        : total
    ), 0);
    return {
      budget,
      spent,
      progress: spent / budget.amount,
      cycleLabel: formatBudgetCycle(budget.period),
    };
  }), [budgets, transactions]);
  const isBudgetDataLoading = isBudgetLoading || isLoading;
  const goalCards = useMemo(() => goals.map((goal) => {
    const linkedAmount = transactions.reduce((total, transaction) => {
      if (transaction.goalId !== goal.id) return total;
      return total + (transaction.type === 'income' ? transaction.amount : -transaction.amount);
    }, 0);
    const savedAmount = linkedAmount;
    return {
      goal,
      savedAmount,
      progress: savedAmount / goal.targetAmount,
      remaining: Math.max(0, goal.targetAmount - savedAmount),
      daysLeft: getDaysUntilDate(goal.dueDate),
      linkedTransactionCount: transactions.filter((transaction) => transaction.goalId === goal.id).length,
    };
  }), [goals, transactions]);
  const goalNames = useMemo(() => goals.reduce<Record<string, string>>((result, goal) => {
    result[goal.id] = goal.title;
    return result;
  }, {}), [goals]);

  function openAddForm(type: TransactionType = 'expense') {
    setEditingTransactionId(null);
    setTransactionType(type);
    setCategory(availableCategories[type][0].name);
    setAmount('');
    setNote('');
    setLinkedGoalId(null);
    setSelectedSourceId(sources[0]?.id ?? null);
    setIsCreatingCategory(false);
    setCategoryDraft('');
    setCategoryIcon('tag-outline');
    transactionProgress.setValue(0);
    setIsAddVisible(true);
  }

  const openEditTransaction = useCallback((transaction: Transaction) => {
    const selectedCategory = availableCategories[transaction.type]
      .find((item) => item.name === transaction.category);
    setEditingTransactionId(transaction.id);
    setTransactionType(transaction.type);
    setCategory(transaction.category);
    setCategoryIcon(selectedCategory?.icon ?? 'tag-outline');
    setAmount(String(transaction.amount));
    setNote(transaction.title === transaction.category ? '' : transaction.title);
    setLinkedGoalId(transaction.goalId ?? null);
    setSelectedSourceId(transaction.sourceId ?? null);
    setIsCreatingCategory(false);
    setCategoryDraft('');
    transactionProgress.setValue(0);
    setIsAddVisible(true);
  }, [availableCategories, transactionProgress]);

  async function saveCustomCategory() {
    const name = categoryDraft.trim();
    if (!name) {
      showAppDialog('Chưa có tên danh mục', 'Nhập tên danh mục bạn muốn tạo nhé.');
      return;
    }

    if (availableCategories[transactionType].some(
      (item) => item.name.toLocaleLowerCase() === name.toLocaleLowerCase(),
    )) {
      showAppDialog('Danh mục đã tồn tại', 'Hãy chọn một tên khác cho danh mục này.');
      return;
    }

    const newCategory: CategoryOption = { name, icon: categoryIcon };
    const updatedCategories = {
      ...customCategories,
      [transactionType]: [...customCategories[transactionType], newCategory],
    };
    try {
      await AsyncStorage.setItem(CATEGORY_STORAGE_KEY, JSON.stringify(updatedCategories));
      setCustomCategories(updatedCategories);
      setCategory(name);
      setCategoryDraft('');
      setCategoryIcon('tag-outline');
      closeCategoryModal();
    } catch (error) {
      console.error('Không thể lưu danh mục:', error);
      showAppDialog('Chưa lưu được danh mục', 'Vui lòng thử tạo danh mục lại.');
    }
  }

  async function saveTransaction() {
    const parsedAmount = Number(amount.replace(/[^\d]/g, ''));
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      showAppDialog('Số tiền chưa hợp lệ', 'Bạn hãy nhập số tiền lớn hơn 0 nhé.');
      return;
    }

    const existingTransaction = editingTransactionId
      ? transactions.find((item) => item.id === editingTransactionId)
      : undefined;
    if (editingTransactionId && !existingTransaction) {
      showAppDialog('Không tìm thấy giao dịch', 'Giao dịch này không còn tồn tại.');
      return;
    }

    if (linkedGoalId) {
      if (!goals.some((goal) => goal.id === linkedGoalId)) {
        showAppDialog('Mục tiêu không hợp lệ', 'Hãy chọn lại mục tiêu cần liên kết.');
        return;
      }

      if (transactionType === 'expense') {
        const currentSavedAmount = goalCards.find(({ goal }) => goal.id === linkedGoalId)?.savedAmount ?? 0;
        const availableAmount = existingTransaction?.goalId === linkedGoalId
          ? currentSavedAmount + (
            existingTransaction.type === 'expense'
              ? existingTransaction.amount
              : -existingTransaction.amount
          )
          : currentSavedAmount;
        if (parsedAmount > availableAmount) {
          showAppDialog(
            'Số dư mục tiêu không đủ',
            `Mục tiêu hiện có ${formatMoney(availableAmount)} để sử dụng.`,
          );
          return;
        }
      }
    }
    if (selectedSourceId && !sources.some((source) => source.id === selectedSourceId)) {
      showAppDialog('Nguồn tiền không hợp lệ', 'Hãy chọn lại nguồn tiền cần liên kết.');
      return;
    }

    const selectedCategory = availableCategories[transactionType].find((item) => item.name === category)
      ?? availableCategories[transactionType][0];
    const now = new Date();
    const transaction: Transaction = {
      id: existingTransaction?.id ?? `${now.getTime()}`,
      title: note.trim() || selectedCategory.name,
      category: selectedCategory.name,
      icon: selectedCategory.icon,
      amount: parsedAmount,
      type: transactionType,
      time: existingTransaction?.time
        ?? `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`,
      date: existingTransaction?.date ?? getLocalDate(selectedDate),
      ...(linkedGoalId ? { goalId: linkedGoalId } : {}),
      ...(selectedSourceId ? { sourceId: selectedSourceId } : {}),
    };
    const updatedTransactions = existingTransaction
      ? transactions.map((item) => item.id === existingTransaction.id ? transaction : item)
      : [...transactions, transaction];

    try {
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(updatedTransactions));
      setTransactions(updatedTransactions);
      closeAddForm();
    } catch (error) {
      console.error('Không thể lưu giao dịch:', error);
      showAppDialog('Chưa lưu được giao dịch', 'Vui lòng thử lưu lại một lần nữa.');
    }
  }

  const deleteTransaction = useCallback(async (transactionId: string, closeEditor = false) => {
    const updatedTransactions = transactions.filter((item) => item.id !== transactionId);
    try {
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(updatedTransactions));
      setTransactions(updatedTransactions);
      if (closeEditor) closeAddForm();
    } catch (error) {
      console.error('Không thể xóa giao dịch:', error);
      showAppDialog('Chưa xóa được giao dịch', 'Vui lòng thử xóa lại một lần nữa.');
    }
  }, [closeAddForm, transactions]);

  const confirmDeleteTransaction = useCallback((
    transaction: Transaction,
    closeEditor = false,
  ) => {
    setDialog({
      title: 'Xóa giao dịch?',
      message: `Bạn có chắc muốn xóa “${transaction.title}” không? Thay đổi này sẽ cập nhật lại ngân sách và mục tiêu liên quan.`,
      onConfirm: () => {
        void deleteTransaction(transaction.id, closeEditor);
      },
    });
  }, [deleteTransaction]);

  function confirmDeleteEditedTransaction() {
    const transaction = transactions.find((item) => item.id === editingTransactionId);
    if (!transaction) {
      showAppDialog('Không tìm thấy giao dịch', 'Giao dịch này không còn tồn tại.');
      return;
    }
    confirmDeleteTransaction(transaction, true);
  }

  function renderSourceOptions(
    selectedId: string | null,
    onSelect: (sourceId: string | null) => void,
    emptyLabel: string,
    allowCreateWhenEmpty = false,
  ) {
    if (isSourcesLoading) {
      return <Text style={styles.sourcePickerHint}>Đang tải nguồn tiền...</Text>;
    }
    if (sources.length === 0) {
      return allowCreateWhenEmpty ? (
        <Pressable
          onPress={() => openSourceModal()}
          style={({ pressed }) => [styles.createSourceInline, pressed && styles.pressFeedback]}
          accessibilityRole="button"
        >
          <MaterialCommunityIcons name="plus" size={16} color={COLORS.blue} />
          <Text style={styles.createSourceInlineText}>Tạo nguồn tiền</Text>
        </Pressable>
      ) : (
        <Text style={styles.sourcePickerHint}>Chưa có nguồn tiền; ngân sách đang tính tất cả.</Text>
      );
    }

    return (
      <View style={styles.sourceOptions}>
        <Pressable
          onPress={() => onSelect(null)}
          style={({ pressed }) => [
            styles.sourceOption,
            selectedId === null && styles.sourceOptionSelected,
            pressed && styles.pressFeedback,
          ]}
          accessibilityRole="button"
          accessibilityState={{ selected: selectedId === null }}
        >
          <Text style={[
            styles.sourceOptionText,
            selectedId === null && styles.sourceOptionTextSelected,
          ]}>{emptyLabel}</Text>
        </Pressable>
        {sources.map((source) => {
          const option = MONEY_SOURCE_TYPES.find(({ type }) => type === source.type);
          const isSelected = selectedId === source.id;
          return (
            <Pressable
              key={source.id}
              onPress={() => onSelect(source.id)}
              style={({ pressed }) => [
                styles.sourceOption,
                isSelected && styles.sourceOptionSelected,
                pressed && styles.pressFeedback,
              ]}
              accessibilityRole="button"
              accessibilityState={{ selected: isSelected }}
            >
              <MaterialCommunityIcons
                name={option?.icon ?? 'wallet-outline'}
                size={15}
                color={isSelected ? COLORS.blue : palette.muted}
              />
              <Text
                numberOfLines={1}
                style={[
                  styles.sourceOptionText,
                  isSelected && styles.sourceOptionTextSelected,
                ]}
              >
                {source.name}
              </Text>
            </Pressable>
          );
        })}
      </View>
    );
  }

  const selectedDateKey = getLocalDate(selectedDate);
  const isViewingToday = selectedDateKey === getLocalDate();
  const selectedDateLabel = isViewingToday
    ? 'Hôm nay'
    : (selectedDate.getFullYear() === new Date().getFullYear()
      ? SHORT_DATE_FORMATTER
      : SHORT_DATE_WITH_YEAR_FORMATTER).format(selectedDate);
  const historyTitle = isViewingToday ? 'Lịch sử hôm nay' : 'Lịch sử giao dịch';

  function renderBudgetScreen() {
    return (
      <>
        <View style={[
          styles.pageHeading,
          styles.actionPageHeading,
          { flexDirection: 'column', alignItems: 'stretch', justifyContent: 'flex-start' },
        ]}>
          <View style={styles.pageHeadingCopy}>
            <Text style={styles.pageTitle}>Ngân sách</Text>
            <Text style={styles.pageSubtitle} numberOfLines={2}>
              Đặt giới hạn cho từng khoản chi.
            </Text>
          </View>
          <Pressable
            onPress={() => openBudgetModal()}
            disabled={isBudgetDataLoading}
            style={({ pressed }) => [
              styles.budgetAddButton,
              styles.actionPageButton,
              { width: '100%', alignSelf: 'stretch', justifyContent: 'center' },
              pressed && styles.pressFeedback,
            ]}
            accessibilityRole="button"
            accessibilityLabel="Tạo ngân sách"
            accessibilityState={{ disabled: isBudgetDataLoading }}
          >
            <MaterialCommunityIcons name="plus" size={18} color="#FFFFFF" />
            <Text style={styles.budgetAddButtonText}>Tạo ngân sách</Text>
          </Pressable>
        </View>

        <View style={styles.budgetOverview}>
          <View style={styles.budgetOverviewIcon}>
            <MaterialCommunityIcons name="target" size={22} color="#FFFFFF" />
          </View>
          <View style={styles.budgetOverviewCopy}>
            <Text style={styles.budgetOverviewTitle}>Ngân sách theo danh mục</Text>
            <Text style={styles.budgetOverviewSubtitle}>
              {isBudgetDataLoading
                ? 'Đang tải mục tiêu...'
                : budgets.length === 1
                  ? '1 danh mục đang được theo dõi'
                  : `${budgets.length} danh mục đang được theo dõi`}
            </Text>
          </View>
          <Text style={styles.budgetOverviewCount}>{budgets.length}</Text>
        </View>

        <ScrollView
          style={styles.screenListScroll}
          contentContainerStyle={styles.screenListContent}
          showsVerticalScrollIndicator={false}
        >
          {isBudgetDataLoading ? (
            <View style={styles.loadingState}>
              <ActivityIndicator color={COLORS.blue} />
              <Text style={styles.emptyCaption}>Đang tải ngân sách...</Text>
            </View>
          ) : budgetCards.length === 0 ? (
            <View style={styles.budgetEmptyCard}>
              <View style={styles.emptyIcon}>
                <MaterialCommunityIcons name="chart-box-outline" size={27} color={COLORS.blue} />
              </View>
              <Text style={styles.emptyTitle}>Chưa có ngân sách</Text>
              <Text style={styles.emptyCaption}>
                Tạo hạn mức theo danh mục để theo dõi chi tiêu mỗi tuần, tháng hoặc năm.
              </Text>
            </View>
          ) : (
            <View style={styles.budgetCards}>
              {budgetCards.map(({ budget, spent, progress, cycleLabel }) => {
                const progressColor = progress >= 1
                  ? COLORS.red
                  : progress >= 0.75 ? '#E6A23C' : COLORS.green;
                const remaining = Math.max(0, budget.amount - spent);
                return (
                  <View key={budget.id} style={styles.budgetCard}>
                    <View style={styles.budgetCardHeader}>
                      <View style={[styles.budgetCategoryIcon, { backgroundColor: palette.paleBlue }]}>
                        <MaterialCommunityIcons name={budget.icon} size={20} color={COLORS.blue} />
                      </View>
                      <View style={styles.budgetCategoryInfo}>
                        <Text style={styles.budgetCategoryName}>{budget.category}</Text>
                        <Text style={styles.budgetCycleLabel}>
                          {budget.period === 'weekly' ? 'Hàng tuần' : budget.period === 'yearly' ? 'Hàng năm' : 'Hàng tháng'}
                          {' · '}{cycleLabel}
                          {budget.sourceId ? ` · ${sourceNames[budget.sourceId] ?? 'Nguồn tiền'}` : ''}
                        </Text>
                      </View>
                      <Pressable
                        onPress={() => openBudgetModal(budget)}
                        style={({ pressed }) => [styles.budgetEditButton, pressed && styles.pressFeedback]}
                        accessibilityRole="button"
                        accessibilityLabel={`Chỉnh sửa ngân sách ${budget.category}`}
                      >
                        <MaterialCommunityIcons name="pencil-outline" size={18} color={palette.muted} />
                      </Pressable>
                    </View>

                    <View style={styles.budgetAmounts}>
                      <Text style={styles.budgetSpent}>{formatMoney(spent)}</Text>
                      <Text style={styles.budgetLimit}>/ {formatMoney(budget.amount)}</Text>
                    </View>
                    <View style={styles.budgetProgressTrack}>
                      <View style={[
                        styles.budgetProgressFill,
                        {
                          width: `${Math.min(progress, 1) * 100}%` as `${number}%`,
                          backgroundColor: progressColor,
                        },
                      ]} />
                    </View>
                    <View style={styles.budgetFooter}>
                      <Text style={styles.budgetProgressLabel}>
                        {Math.round(progress * 100)}% đã dùng
                      </Text>
                      <Text style={[
                        styles.budgetRemaining,
                        progress >= 1 && styles.budgetOverLimit,
                      ]}>
                        {progress >= 1 ? `Vượt ${formatMoney(spent - budget.amount)}` : `Còn ${formatMoney(remaining)}`}
                      </Text>
                    </View>
                  </View>
                );
              })}
            </View>
          )}
        </ScrollView>
      </>
    );
  }

  function renderGoalScreen() {
    return (
      <>
        <View style={[
          styles.pageHeading,
          styles.actionPageHeading,
          { flexDirection: 'column', alignItems: 'stretch', justifyContent: 'flex-start' },
        ]}>
          <View style={styles.pageHeadingCopy}>
            <Text style={styles.pageTitle}>Mục tiêu</Text>
            <Text style={styles.pageSubtitle} numberOfLines={2}>
              Lên kế hoạch cho điều bạn muốn đạt được.
            </Text>
          </View>
          <Pressable
            onPress={() => openGoalModal()}
            disabled={isGoalsLoading}
            style={({ pressed }) => [
              styles.goalAddButton,
              styles.actionPageButton,
              { width: '100%', alignSelf: 'stretch', justifyContent: 'center' },
              pressed && styles.pressFeedback,
            ]}
            accessibilityRole="button"
            accessibilityLabel="Tạo mục tiêu mới"
            accessibilityState={{ disabled: isGoalsLoading }}
          >
            <MaterialCommunityIcons name="plus" size={18} color="#FFFFFF" />
            <Text style={styles.goalAddButtonText}>Tạo mục tiêu</Text>
          </Pressable>
        </View>

        <View style={styles.goalOverview}>
          <View style={styles.goalOverviewIcon}>
            <MaterialCommunityIcons name="flag-checkered" size={21} color="#FFFFFF" />
          </View>
          <View style={styles.goalOverviewCopy}>
            <Text style={styles.goalOverviewTitle}>Kế hoạch của bạn</Text>
            <Text style={styles.goalOverviewSubtitle}>
              {isGoalsLoading
                ? 'Đang tải mục tiêu...'
                : `${goals.length} mục tiêu đang theo dõi`}
            </Text>
          </View>
          <Text style={styles.goalOverviewCount}>{goals.length}</Text>
        </View>

        <ScrollView
          style={styles.screenListScroll}
          contentContainerStyle={styles.screenListContent}
          showsVerticalScrollIndicator={false}
        >
        {isGoalsLoading ? (
          <View style={styles.loadingState}>
            <ActivityIndicator color={COLORS.blue} />
            <Text style={styles.emptyCaption}>Đang tải mục tiêu...</Text>
          </View>
        ) : goalCards.length === 0 ? (
          <View style={styles.goalEmptyCard}>
            <View style={styles.emptyIcon}>
              <MaterialCommunityIcons name="flag-outline" size={27} color={COLORS.blue} />
            </View>
            <Text style={styles.emptyTitle}>Chưa có mục tiêu nào</Text>
            <Text style={styles.emptyCaption}>
              Tạo mục tiêu tiết kiệm, đặt hạn chót và theo dõi tiến độ của bạn.
            </Text>
          </View>
        ) : (
          <View style={styles.goalCards}>
            {goalCards.map(({ goal, savedAmount, progress, remaining, daysLeft, linkedTransactionCount }) => {
              const progressColor = progress >= 1
                ? COLORS.green
                : daysLeft < 0 ? COLORS.red : daysLeft <= 7 ? '#E6A23C' : COLORS.blue;
              const status = progress >= 1
                ? 'Đã hoàn thành'
                : daysLeft < 0
                  ? `Quá hạn ${Math.abs(daysLeft)} ngày`
                  : daysLeft === 0 ? 'Đến hạn hôm nay' : `Còn ${daysLeft} ngày`;
              return (
                <View key={goal.id} style={styles.goalCard}>
                  <View style={styles.goalCardHeader}>
                    <View style={[styles.goalIcon, { backgroundColor: palette.paleBlue }]}>
                      <MaterialCommunityIcons name="flag-variant-outline" size={20} color={COLORS.blue} />
                    </View>
                    <View style={styles.goalTitleInfo}>
                      <Text style={styles.goalTitle} numberOfLines={1}>{goal.title}</Text>
                      <View style={styles.goalDueDateRow}>
                        <MaterialCommunityIcons name="calendar-clock-outline" size={13} color={palette.muted} />
                        <Text style={styles.goalDueDate}>
                          Hạn {GOAL_DUE_DATE_FORMATTER.format(parseLocalDate(goal.dueDate))}
                        </Text>
                      </View>
                      {linkedTransactionCount > 0 && (
                        <Text style={styles.goalLinkedTransactions}>
                          {linkedTransactionCount} giao dịch liên kết
                        </Text>
                      )}
                    </View>
                    <Pressable
                      onPress={() => openGoalModal(goal)}
                      style={({ pressed }) => [styles.budgetEditButton, pressed && styles.pressFeedback]}
                      accessibilityRole="button"
                      accessibilityLabel={`Chỉnh sửa mục tiêu ${goal.title}`}
                    >
                      <MaterialCommunityIcons name="pencil-outline" size={18} color={palette.muted} />
                    </Pressable>
                  </View>

                  <View style={styles.goalAmounts}>
                    <Text style={styles.goalSavedAmount}>{formatMoney(savedAmount)}</Text>
                    <Text style={styles.goalTargetAmount}>/ {formatMoney(goal.targetAmount)}</Text>
                  </View>
                  <View style={styles.budgetProgressTrack}>
                    <View style={[
                      styles.budgetProgressFill,
                      {
                        width: `${Math.min(progress, 1) * 100}%` as `${number}%`,
                        backgroundColor: progressColor,
                      },
                    ]} />
                  </View>
                  <View style={styles.goalCardFooter}>
                    <Text style={styles.budgetProgressLabel}>
                      {Math.round(progress * 100)}% đạt được
                    </Text>
                    <Text style={[styles.goalStatus, progress >= 1 && styles.goalComplete]}>
                      {progress >= 1 ? status : `${status} · còn ${formatMoney(remaining)}`}
                    </Text>
                  </View>
                </View>
              );
            })}
          </View>
        )}
        </ScrollView>
      </>
    );
  }

  function renderSourcesScreen() {
    return (
      <>
        <View style={[
          styles.pageHeading,
          styles.actionPageHeading,
          { flexDirection: 'column', alignItems: 'stretch', justifyContent: 'flex-start' },
        ]}>
          <View style={styles.pageHeadingCopy}>
            <Text style={styles.pageTitle}>Nguồn tiền</Text>
            <Text style={styles.pageSubtitle} numberOfLines={2}>
              Theo dõi tiền mặt, tài khoản, thẻ và ví điện tử.
            </Text>
          </View>
          <Pressable
            onPress={() => openSourceModal()}
            style={({ pressed }) => [
              styles.sourceAddButton,
              styles.actionPageButton,
              pressed && styles.pressFeedback,
            ]}
            accessibilityRole="button"
          >
            <MaterialCommunityIcons name="plus" size={18} color="#FFFFFF" />
            <Text style={styles.sourceAddButtonText}>Thêm nguồn tiền</Text>
          </Pressable>
        </View>

        <View style={styles.sourceOverview}>
          <View style={styles.sourceOverviewIcon}>
            <MaterialCommunityIcons name="wallet-outline" size={21} color="#FFFFFF" />
          </View>
          <View style={styles.sourceOverviewCopy}>
            <Text style={styles.sourceOverviewTitle}>Tổng số dư</Text>
            <Text style={styles.sourceOverviewSubtitle}>
              {isSourcesLoading
                ? 'Đang tải nguồn tiền...'
                : `${sources.length} nguồn tiền đang theo dõi`}
            </Text>
          </View>
          <Text style={styles.sourceOverviewBalance}>{formatMoney(totalSourceBalance)}</Text>
        </View>

        <ScrollView
          style={styles.screenListScroll}
          contentContainerStyle={styles.screenListContent}
          showsVerticalScrollIndicator={false}
        >
          {isSourcesLoading ? (
            <View style={styles.loadingState}>
              <ActivityIndicator color={COLORS.blue} />
              <Text style={styles.emptyCaption}>Đang tải nguồn tiền...</Text>
            </View>
          ) : sourceCards.length === 0 ? (
            <View style={styles.sourceEmptyCard}>
              <View style={styles.emptyIcon}>
                <MaterialCommunityIcons name="wallet-outline" size={27} color={COLORS.blue} />
              </View>
              <Text style={styles.emptyTitle}>Chưa có nguồn tiền</Text>
              <Text style={styles.emptyCaption}>
                Tạo ví tiền mặt, tài khoản ngân hàng, thẻ hoặc ví điện tử để gắn vào giao dịch.
              </Text>
            </View>
          ) : (
            <View style={styles.sourceCards}>
              {sourceCards.map(({ source, balance, transactionCount }) => {
                const sourceTypeOption = MONEY_SOURCE_TYPES.find(({ type }) => type === source.type);
                return (
                  <View key={source.id} style={styles.sourceCard}>
                    <View style={styles.sourceCardHeader}>
                      <View style={[styles.sourceIcon, { backgroundColor: palette.paleBlue }]}>
                        <MaterialCommunityIcons
                          name={sourceTypeOption?.icon ?? 'wallet-outline'}
                          size={20}
                          color={COLORS.blue}
                        />
                      </View>
                      <View style={styles.sourceInfo}>
                        <Text style={styles.sourceName} numberOfLines={1}>{source.name}</Text>
                        <Text style={styles.sourceTypeLabel}>
                          {sourceTypeOption?.label ?? 'Nguồn tiền'}
                        </Text>
                      </View>
                      <Pressable
                        onPress={() => openSourceModal(source)}
                        style={({ pressed }) => [styles.sourceActionButton, pressed && styles.pressFeedback]}
                        accessibilityRole="button"
                        accessibilityLabel={`Chỉnh sửa nguồn tiền ${source.name}`}
                      >
                        <MaterialCommunityIcons name="pencil-outline" size={17} color={palette.muted} />
                      </Pressable>
                      <Pressable
                        onPress={() => confirmDeleteSource(source)}
                        style={({ pressed }) => [styles.sourceActionButton, pressed && styles.pressFeedback]}
                        accessibilityRole="button"
                        accessibilityLabel={`Xóa nguồn tiền ${source.name}`}
                      >
                        <MaterialCommunityIcons name="trash-can-outline" size={17} color={COLORS.red} />
                      </Pressable>
                    </View>
                    <View style={styles.sourceBalanceRow}>
                      <View>
                        <Text style={styles.sourceBalanceLabel}>Số dư hiện tại</Text>
                        <Text style={styles.sourceOpeningBalance}>
                          Ban đầu {formatMoney(source.openingBalance)} · {transactionCount} giao dịch
                        </Text>
                      </View>
                      <Text style={[
                        styles.sourceBalance,
                        balance < 0 && styles.expenseText,
                      ]}>
                        {formatMoney(balance)}
                      </Text>
                    </View>
                  </View>
                );
              })}
            </View>
          )}
        </ScrollView>
      </>
    );
  }

  function confirmDialogAction() {
    const onConfirm = dialog?.onConfirm;
    if (!onConfirm) {
      closeDialog();
      return;
    }
    closeDialog(onConfirm);
  }

  function renderDialog() {
    if (!dialog) return null;

    return (
      <Animated.View style={[styles.dialogOverlay, { opacity: dialogProgress }]}>
        <Pressable
          style={styles.dialogScrim}
          onPress={() => closeDialog()}
          accessibilityRole="button"
          accessibilityLabel="Đóng thông báo"
        />
        <Animated.View style={[
          styles.dialogCard,
          {
            transform: [{
              scale: dialogProgress.interpolate({
                inputRange: [0, 1],
                outputRange: [0.94, 1],
              }),
            }],
          },
        ]}>
          <View style={styles.dialogIcon}>
            <MaterialCommunityIcons
              name={dialog.onConfirm ? 'trash-can-outline' : 'information-outline'}
              size={23}
              color={dialog.onConfirm ? COLORS.red : COLORS.blue}
            />
          </View>
          <Text style={styles.dialogTitle}>{dialog.title}</Text>
          <Text style={styles.dialogMessage}>{dialog.message}</Text>
          {dialog.onConfirm ? (
            <View style={styles.dialogActions}>
              <Pressable
                onPress={() => closeDialog()}
                style={({ pressed }) => [
                  styles.dialogCancelButton,
                  pressed && styles.pressFeedback,
                ]}
                accessibilityRole="button"
              >
                <Text style={styles.dialogCancelText}>Hủy</Text>
              </Pressable>
              <Pressable
                onPress={confirmDialogAction}
                style={({ pressed }) => [
                  styles.dialogConfirmButton,
                  pressed && styles.pressFeedback,
                ]}
                accessibilityRole="button"
              >
                <Text style={styles.dialogConfirmText}>
                  {dialog.confirmLabel ?? 'Xóa giao dịch'}
                </Text>
              </Pressable>
            </View>
          ) : (
            <Pressable
              onPress={() => closeDialog()}
              style={({ pressed }) => [styles.dialogButton, pressed && styles.pressFeedback]}
              accessibilityRole="button"
            >
              <Text style={styles.dialogButtonText}>Đã hiểu</Text>
            </Pressable>
          )}
        </Animated.View>
      </Animated.View>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      <StatusBar style={isDarkMode ? 'light' : 'dark'} />
      <Animated.View style={[
        styles.mainContent,
        {
          opacity: screenProgress,
          transform: [{
            translateY: screenProgress.interpolate({
              inputRange: [0, 1],
              outputRange: [14, 0],
            }),
          }],
        },
      ]}>
        <View style={styles.appHeader}>
          <View style={styles.brand}>
            <View style={styles.brandMark}>
              <MaterialCommunityIcons name="wallet-plus-outline" size={20} color="#FFFFFF" />
            </View>
            <Text style={styles.brandName}>Tidy<Text style={styles.brandAccent}> Money</Text></Text>
          </View>
          <TouchableOpacity
            onPress={toggleTheme}
            style={styles.headerAction}
            activeOpacity={0.75}
            accessibilityRole="button"
            accessibilityLabel={isDarkMode ? 'Chuyển sang giao diện sáng' : 'Chuyển sang giao diện tối'}
          >
            <Animated.View style={{ transform: [{ scale: themeIconScale }] }}>
              <MaterialCommunityIcons
                name={isDarkMode ? 'white-balance-sunny' : 'moon-waning-crescent'}
                size={21}
                color={palette.text}
              />
            </Animated.View>
          </TouchableOpacity>
        </View>

        <Animated.View
          key={activeTab}
          style={[
            styles.tabContent,
            {
              opacity: tabProgress,
            },
          ]}
        >
        {activeTab === 'transactions' ? (
          <>
        <View style={styles.pageHeading}>
          <View>
            <Text style={styles.pageTitle}>Giao dịch</Text>
            <Text style={styles.pageSubtitle}>Cùng tidy chăm chút từng khoản nhỏ.</Text>
          </View>
          <Pressable
            onPress={() => datePickerRef.current?.open()}
            style={({ pressed }) => [styles.dateBadge, pressed && styles.pressFeedback]}
            accessibilityRole="button"
            accessibilityLabel={`Chọn ngày. Đang xem ${selectedDateLabel}`}
          >
            <MaterialCommunityIcons name="calendar-blank-outline" size={15} color={COLORS.blue} />
            <Text style={styles.dateBadgeText}>{selectedDateLabel}</Text>
            <MaterialCommunityIcons name="chevron-down" size={14} color={COLORS.blue} />
          </Pressable>
        </View>

        <View style={styles.summaryCard}>
          <View style={styles.summaryGlow} />
          <View style={styles.summaryTopline}>
            <View>
              <Text style={styles.summaryEyebrow}>
                {isViewingToday ? 'CÒN LẠI HÔM NAY' : 'THU CHI TRONG NGÀY'}
              </Text>
              <Text style={styles.summaryAmount}>{formatMoney(totals.income - totals.expense)}</Text>
            </View>
            <View style={styles.summaryIcon}>
              <MaterialCommunityIcons name="chart-donut" size={21} color="#FFFFFF" />
            </View>
          </View>
          <View style={styles.summaryDivider} />
          <View style={styles.summaryBreakdown}>
            <View style={styles.summaryItem}>
              <View style={styles.summaryLabelRow}>
                <View style={[styles.summaryDot, { backgroundColor: '#78E4BC' }]} />
                <Text style={styles.summaryLabel}>Thu nhập</Text>
              </View>
              <Text style={[styles.summaryValue, styles.summaryValueIncome]}>
                + {formatMoney(totals.income)}
              </Text>
            </View>
            <View style={styles.summaryItem}>
              <View style={styles.summaryLabelRow}>
                <View style={[styles.summaryDot, { backgroundColor: '#FFB0B4' }]} />
                <Text style={styles.summaryLabel}>Chi tiêu</Text>
              </View>
              <Text style={[styles.summaryValue, styles.summaryValueExpense]}>
                − {formatMoney(totals.expense)}
              </Text>
            </View>
          </View>
        </View>

        <View style={styles.listHeading}>
          <View>
            <Text style={styles.sectionTitle}>{historyTitle}</Text>
            <Text style={styles.sectionSubtitle}>{formatDateLabel(selectedDate)}</Text>
          </View>
          <Text style={styles.transactionCount}>{selectedDateTransactions.length} giao dịch</Text>
        </View>

        <View style={styles.filterBar}>
          {([
            ['all', 'Tất cả'],
            ['expense', 'Chi tiêu'],
            ['income', 'Thu nhập'],
          ] as [FilterType, string][]).map(([value, label]) => (
            <Pressable
              key={value}
              onPress={() => setFilter(value)}
              style={({ pressed }) => [
                styles.filterOption,
                filter === value && styles.filterOptionActive,
                pressed && styles.pressFeedback,
              ]}
              accessibilityRole="button"
              accessibilityState={{ selected: filter === value }}
            >
              <Text style={[
                styles.filterText,
                filter === value && styles.filterTextActive,
                filter === 'expense' && value === 'expense' && styles.filterTextExpense,
                filter === 'income' && value === 'income' && styles.filterTextIncome,
              ]}>
                {label}
              </Text>
            </Pressable>
          ))}
        </View>

        <Animated.View style={[
          styles.transactionListViewport,
          {
            opacity: listProgress,
            transform: [{
              translateY: listProgress.interpolate({
                inputRange: [0, 1],
                outputRange: [8, 0],
              }),
            }],
          },
        ]}>
          <ScrollView
            style={styles.screenListScroll}
            contentContainerStyle={styles.transactionListScrollContent}
            showsVerticalScrollIndicator={false}
          >
            <TransactionHistory
              isLoading={isLoading}
              transactions={visibleTransactions}
              goalNames={goalNames}
              sourceNames={sourceNames}
              onEdit={openEditTransaction}
              onLongPressDelete={confirmDeleteTransaction}
              styles={styles}
            />
          </ScrollView>
        </Animated.View>
          </>
        ) : activeTab === 'budgets' ? renderBudgetScreen()
          : activeTab === 'goals' ? renderGoalScreen()
            : renderSourcesScreen()}
        </Animated.View>

        {activeTab === 'transactions' && (
          <TouchableOpacity
            onPress={() => openAddForm()}
            style={styles.fab}
            accessibilityRole="button"
            accessibilityLabel="Thêm giao dịch"
            activeOpacity={0.75}
          >
            <MaterialCommunityIcons name="plus" size={27} color="#FFFFFF" />
          </TouchableOpacity>
        )}
      </Animated.View>

      <SafeAreaView style={styles.bottomSafeArea} edges={['bottom']}>
        <View style={styles.bottomBar}>
          {[
            { label: 'Tổng quan', icon: 'view-dashboard-outline' as const, tab: null },
            { label: 'Giao dịch', icon: 'swap-horizontal' as const, tab: 'transactions' as const },
            { label: 'Ngân sách', icon: 'chart-box-outline' as const, tab: 'budgets' as const },
            { label: 'Mục tiêu', icon: 'flag-checkered' as const, tab: 'goals' as const },
            { label: 'Nguồn tiền', icon: 'wallet-outline' as const, tab: 'sources' as const },
          ].map((item) => {
            const isSelected = item.tab === activeTab;
            const isDisabled = item.tab === null;
            return (
              <Pressable
                key={item.label}
                onPress={() => {
                  if (item.tab) navigateToTab(item.tab);
                }}
                style={({ pressed }) => [
                  styles.navItem,
                  isSelected && styles.navItemActive,
                  pressed && styles.navItemPressed,
                ]}
                disabled={isDisabled}
                accessibilityRole="button"
                accessibilityState={{ selected: isSelected, disabled: isDisabled }}
                android_ripple={{ color: '#EFF5FC', borderless: true }}
              >
                <MaterialCommunityIcons
                  name={item.icon}
                  size={21}
                  color={isSelected ? COLORS.blue : palette.inactiveNav}
                />
                <Text style={[styles.navLabel, isSelected && styles.navLabelActive]}>{item.label}</Text>
              </Pressable>
            );
          })}
        </View>
      </SafeAreaView>

      {isAddVisible && (
        <View style={styles.transactionModalOverlay}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.modalRoot}
        >
          <Animated.View style={[styles.modalScrim, { opacity: transactionProgress }]}>
            <Pressable
              style={styles.scrimDismiss}
              onPress={closeAddForm}
              accessibilityRole="button"
              accessibilityLabel="Đóng thêm giao dịch"
            />
          </Animated.View>
          <Animated.View style={[
            styles.sheet,
            {
              opacity: transactionProgress,
              transform: [{
                translateY: transactionProgress.interpolate({
                  inputRange: [0, 1],
                  outputRange: [56, 0],
                }),
              }],
            },
          ]}>
            <View style={styles.sheetHandle} />
            <View style={styles.sheetHeading}>
              <View>
                <Text style={styles.sheetTitle}>
                  {editingTransactionId ? 'Sửa giao dịch' : 'Thêm giao dịch'}
                </Text>
                <Text style={styles.sheetSubtitle}>
                  {editingTransactionId
                    ? 'Cập nhật thông tin giao dịch của bạn.'
                    : 'Ghi lại để bạn luôn an tâm nhé.'}
                </Text>
              </View>
              <Pressable
                onPress={closeAddForm}
                style={styles.closeButton}
                accessibilityRole="button"
                accessibilityLabel="Đóng"
              >
                <MaterialCommunityIcons name="close" size={20} color={palette.muted} />
              </Pressable>
            </View>

            <ScrollView
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.sheetContent}
            >
              <View style={styles.typeSwitch}>
                {([
                  ['expense', 'Chi tiêu', 'arrow-top-right'],
                  ['income', 'Thu nhập', 'arrow-bottom-left'],
                ] as [TransactionType, string, Transaction['icon']][]).map(([type, label, icon]) => (
                  <Pressable
                    key={type}
                    onPress={() => {
                      setTransactionType(type);
                      setCategory(availableCategories[type][0].name);
                      setCategoryIcon('tag-outline');
                      setIsCreatingCategory(false);
                      setCategoryDraft('');
                    }}
                    style={({ pressed }) => [
                      styles.typeOption,
                      transactionType === type && type === 'expense' && styles.typeOptionExpense,
                      transactionType === type && type === 'income' && styles.typeOptionIncome,
                      pressed && styles.pressFeedback,
                    ]}
                    accessibilityRole="button"
                    accessibilityState={{ selected: transactionType === type }}
                  >
                    <MaterialCommunityIcons
                      name={icon}
                      size={17}
                      color={transactionType === type ? '#FFFFFF' : palette.muted}
                    />
                    <Text style={[
                      styles.typeOptionText,
                      transactionType === type && styles.typeOptionTextActive,
                    ]}>{label}</Text>
                  </Pressable>
                ))}
              </View>

              <Text style={styles.inputLabel}>Số tiền</Text>
              <View style={styles.amountInputWrap}>
                <TextInput
                  value={amount ? Number(amount).toLocaleString('vi-VN') : ''}
                  onChangeText={(value) => setAmount(value.replace(/[^\d]/g, ''))}
                  placeholder="0"
                  placeholderTextColor={palette.placeholder}
                  keyboardType="number-pad"
                  style={styles.amountInput}
                  accessibilityLabel="Số tiền giao dịch"
                />
                <Text style={styles.currencySuffix}>₫</Text>
              </View>

              <Text style={styles.inputLabel}>Nguồn tiền</Text>
              {renderSourceOptions(
                selectedSourceId,
                setSelectedSourceId,
                'Không chọn nguồn',
                true,
              )}

              <Text style={styles.inputLabel}>Danh mục</Text>
              <View style={styles.categoryGrid}>
                {availableCategories[transactionType].map((item) => (
                  <Pressable
                    key={item.name}
                    onPress={() => setCategory(item.name)}
                    style={({ pressed }) => [
                      styles.categoryOption,
                      category === item.name && (transactionType === 'expense'
                        ? styles.categoryOptionExpense
                        : styles.categoryOptionIncome),
                      pressed && styles.pressFeedback,
                    ]}
                    accessibilityRole="button"
                    accessibilityState={{ selected: category === item.name }}
                  >
                    <MaterialCommunityIcons
                      name={item.icon}
                      size={17}
                      color={category === item.name
                        ? transactionType === 'expense' ? COLORS.red : COLORS.green
                        : palette.muted}
                    />
                    <Text style={[
                      styles.categoryText,
                      category === item.name && (transactionType === 'expense'
                        ? styles.categoryTextExpense
                        : styles.categoryTextIncome),
                    ]}>{item.name}</Text>
                  </Pressable>
                ))}
                <Pressable
                  onPress={() => {
                    setCategoryDraft('');
                    setCategoryIcon('tag-outline');
                    setIsCreatingCategory(true);
                  }}
                  style={({ pressed }) => [styles.addCategoryOption, pressed && styles.pressFeedback]}
                  accessibilityRole="button"
                >
                  <MaterialCommunityIcons name="plus" size={17} color={COLORS.blue} />
                  <Text style={styles.addCategoryText}>Tạo danh mục</Text>
                </Pressable>
              </View>

              <Text style={styles.inputLabel}>Ghi chú <Text style={styles.optionalText}>· không bắt buộc</Text></Text>
              <TextInput
                value={note}
                onChangeText={setNote}
                placeholder="Ví dụ: Cà phê cùng bạn"
                placeholderTextColor={palette.placeholder}
                style={styles.noteInput}
                returnKeyType="done"
                maxLength={60}
                accessibilityLabel="Ghi chú giao dịch"
              />

              <Text style={styles.inputLabel}>
                Gắn với mục tiêu <Text style={styles.optionalText}>· không bắt buộc</Text>
              </Text>
              {isGoalsLoading ? (
                <Text style={styles.goalLinkHint}>Đang tải mục tiêu...</Text>
              ) : goals.length === 0 ? (
                <Text style={styles.goalLinkHint}>
                  Tạo mục tiêu trước để liên kết giao dịch.
                </Text>
              ) : (
                <View style={styles.goalLinkOptions}>
                  <Pressable
                    onPress={() => {
                      setLinkedGoalId(null);
                    }}
                    style={({ pressed }) => [
                      styles.goalLinkOption,
                      linkedGoalId === null && styles.goalLinkOptionSelected,
                      pressed && styles.pressFeedback,
                    ]}
                    accessibilityRole="button"
                    accessibilityState={{ selected: linkedGoalId === null }}
                  >
                    <MaterialCommunityIcons
                      name="link-off"
                      size={16}
                      color={linkedGoalId === null ? COLORS.blue : palette.muted}
                    />
                    <Text style={[
                      styles.goalLinkOptionText,
                      linkedGoalId === null && styles.goalLinkOptionTextSelected,
                    ]}>Không liên kết</Text>
                  </Pressable>
                  {goals.map((goal) => (
                    <Pressable
                      key={goal.id}
                      onPress={() => {
                        setLinkedGoalId(goal.id === linkedGoalId ? null : goal.id);
                      }}
                      style={({ pressed }) => [
                        styles.goalLinkOption,
                        linkedGoalId === goal.id && styles.goalLinkOptionSelected,
                        pressed && styles.pressFeedback,
                      ]}
                      accessibilityRole="button"
                      accessibilityState={{ selected: linkedGoalId === goal.id }}
                    >
                      <MaterialCommunityIcons
                        name="flag-variant-outline"
                        size={16}
                        color={linkedGoalId === goal.id ? COLORS.blue : palette.muted}
                      />
                      <Text
                        numberOfLines={1}
                        style={[
                          styles.goalLinkOptionText,
                          linkedGoalId === goal.id && styles.goalLinkOptionTextSelected,
                        ]}
                      >
                        {goal.title}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              )}
              {linkedGoalId && (
                <Text style={styles.goalLinkHint}>
                  {transactionType === 'income'
                    ? 'Toàn bộ số tiền thu nhập sẽ được cộng vào mục tiêu.'
                    : 'Toàn bộ số tiền chi tiêu sẽ trừ khỏi mục tiêu; không thể vượt số dư hiện có.'}
                </Text>
              )}

              <View style={editingTransactionId ? styles.transactionFormActions : undefined}>
                <Pressable
                  style={({ pressed }) => [
                    styles.saveButton,
                    transactionType === 'income' && styles.saveButtonIncome,
                    editingTransactionId && styles.transactionFormAction,
                    pressed && styles.pressFeedback,
                  ]}
                  onPress={saveTransaction}
                  accessibilityRole="button"
                >
                  <Text style={styles.saveButtonText}>
                    {editingTransactionId ? 'Lưu lại' : 'Lưu giao dịch'}
                  </Text>
                  <MaterialCommunityIcons name="arrow-right" size={19} color="#FFFFFF" />
                </Pressable>
                {editingTransactionId && (
                  <Pressable
                    onPress={confirmDeleteEditedTransaction}
                    style={({ pressed }) => [
                      styles.transactionDeleteFormButton,
                      styles.transactionFormAction,
                      pressed && styles.pressFeedback,
                    ]}
                    accessibilityRole="button"
                    accessibilityLabel="Xóa giao dịch"
                  >
                    <MaterialCommunityIcons name="trash-can-outline" size={17} color={COLORS.red} />
                    <Text style={styles.transactionDeleteFormText}>Xóa</Text>
                  </Pressable>
                )}
              </View>
            </ScrollView>
          </Animated.View>
        </KeyboardAvoidingView>
        {isCreatingCategory && (
          <View style={styles.categoryModalOverlay}>
            <Animated.View
              pointerEvents="none"
              style={[styles.categoryModalScrim, { opacity: categoryProgress }]}
            />
            <Pressable
              style={styles.scrimDismiss}
              onPress={closeCategoryModal}
              accessibilityRole="button"
              accessibilityLabel="Đóng tạo danh mục"
            />
            <Animated.View style={[
              styles.categoryModal,
              {
                opacity: categoryProgress,
                transform: [{
                  translateY: categoryProgress.interpolate({
                    inputRange: [0, 1],
                    outputRange: [18, 0],
                  }),
                }],
              },
            ]}>
              <View style={styles.categoryModalHeader}>
                <View>
                  <Text style={styles.categoryModalTitle}>Tạo danh mục</Text>
                  <Text style={styles.categoryModalSubtitle}>
                    Chọn tên và biểu tượng bạn thích.
                  </Text>
                </View>
                <Pressable
                  onPress={closeCategoryModal}
                  style={({ pressed }) => [styles.closeButton, pressed && styles.pressFeedback]}
                  accessibilityRole="button"
                  accessibilityLabel="Đóng"
                >
                  <MaterialCommunityIcons name="close" size={20} color={palette.muted} />
                </Pressable>
              </View>
              <TextInput
                value={categoryDraft}
                onChangeText={setCategoryDraft}
                placeholder="Tên danh mục mới"
                placeholderTextColor={palette.placeholder}
                style={styles.categoryNameInput}
                maxLength={24}
                returnKeyType="done"
                accessibilityLabel="Tên danh mục mới"
              />
              <Text style={styles.categoryPickerLabel}>Biểu tượng</Text>
              <ScrollView
                style={styles.categoryIconScroll}
                contentContainerStyle={styles.categoryIconGrid}
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
              >
                {CATEGORY_ICONS.map((icon) => (
                  <Pressable
                    key={icon}
                    onPress={() => setCategoryIcon(icon)}
                    style={({ pressed }) => [
                      styles.categoryIconOption,
                      categoryIcon === icon && (transactionType === 'expense'
                        ? styles.categoryIconOptionExpense
                        : styles.categoryIconOptionIncome),
                      pressed && styles.pressFeedback,
                    ]}
                    accessibilityRole="button"
                    accessibilityLabel={`Chọn biểu tượng ${icon}`}
                    accessibilityState={{ selected: categoryIcon === icon }}
                  >
                    <MaterialCommunityIcons
                      name={icon}
                      size={20}
                      color={categoryIcon === icon
                        ? transactionType === 'expense' ? COLORS.red : COLORS.green
                        : palette.muted}
                    />
                  </Pressable>
                ))}
              </ScrollView>
              <View style={styles.categoryModalActions}>
                <Pressable
                  onPress={closeCategoryModal}
                  style={({ pressed }) => [
                    styles.categoryCancelButton,
                    pressed && styles.pressFeedback,
                  ]}
                  accessibilityRole="button"
                >
                  <Text style={styles.categoryCancelText}>Hủy</Text>
                </Pressable>
                <Pressable
                  onPress={saveCustomCategory}
                  style={({ pressed }) => [
                    styles.categorySaveButton,
                    transactionType === 'income' && styles.saveButtonIncome,
                    pressed && styles.pressFeedback,
                  ]}
                  accessibilityRole="button"
                >
                  <Text style={styles.saveButtonText}>Tạo danh mục</Text>
                  <MaterialCommunityIcons name="check" size={18} color="#FFFFFF" />
                </Pressable>
              </View>
            </Animated.View>
          </View>
        )}
        {dialog && !isSourceModalVisible && renderDialog()}
        </View>
      )}
      {isSourceModalVisible && (
        <View style={styles.sourceModalOverlay}>
          <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
            style={styles.modalRoot}
          >
            <Animated.View style={[styles.modalScrim, { opacity: sourceProgress }]}>
              <Pressable
                style={styles.scrimDismiss}
                onPress={closeSourceModal}
                accessibilityRole="button"
                accessibilityLabel="Đóng nguồn tiền"
              />
            </Animated.View>
            <Animated.View style={[
              styles.sheet,
              styles.sourceSheet,
              {
                opacity: sourceProgress,
                transform: [{
                  translateY: sourceProgress.interpolate({
                    inputRange: [0, 1],
                    outputRange: [48, 0],
                  }),
                }],
              },
            ]}>
              <View style={styles.sheetHandle} />
              <View style={styles.sheetHeading}>
                <View>
                  <Text style={styles.sheetTitle}>
                    {editingSourceId ? 'Sửa nguồn tiền' : 'Thêm nguồn tiền'}
                  </Text>
                  <Text style={styles.sheetSubtitle}>
                    Quản lý số dư và cách bạn thanh toán.
                  </Text>
                </View>
                <Pressable
                  onPress={closeSourceModal}
                  style={styles.closeButton}
                  accessibilityRole="button"
                  accessibilityLabel="Đóng"
                >
                  <MaterialCommunityIcons name="close" size={20} color={palette.muted} />
                </Pressable>
              </View>
              <ScrollView
                keyboardShouldPersistTaps="handled"
                showsVerticalScrollIndicator={false}
                contentContainerStyle={styles.sheetContent}
              >
                <Text style={styles.inputLabel}>Loại nguồn tiền</Text>
                <View style={styles.sourceTypeGrid}>
                  {MONEY_SOURCE_TYPES.map((option) => (
                    <Pressable
                      key={option.type}
                      onPress={() => setSourceType(option.type)}
                      style={({ pressed }) => [
                        styles.sourceTypeOption,
                        sourceType === option.type && styles.sourceTypeOptionActive,
                        pressed && styles.pressFeedback,
                      ]}
                      accessibilityRole="button"
                      accessibilityState={{ selected: sourceType === option.type }}
                    >
                      <MaterialCommunityIcons
                        name={option.icon}
                        size={17}
                        color={sourceType === option.type ? COLORS.blue : palette.muted}
                      />
                      <Text style={[
                        styles.sourceTypeOptionText,
                        sourceType === option.type && styles.sourceTypeOptionTextActive,
                      ]}>
                        {option.label}
                      </Text>
                    </Pressable>
                  ))}
                </View>

                <Text style={styles.inputLabel}>Tên nguồn tiền</Text>
                <TextInput
                  value={sourceName}
                  onChangeText={setSourceName}
                  placeholder="Ví dụ: Tiền mặt, Vietcombank"
                  placeholderTextColor={palette.placeholder}
                  style={styles.noteInput}
                  maxLength={32}
                  returnKeyType="next"
                  accessibilityLabel="Tên nguồn tiền"
                />

                <Text style={styles.inputLabel}>Số dư ban đầu</Text>
                <View style={styles.amountInputWrap}>
                  <TextInput
                    value={sourceOpeningBalance
                      ? Number(sourceOpeningBalance).toLocaleString('vi-VN')
                      : ''}
                    onChangeText={(value) => setSourceOpeningBalance(value.replace(/[^\d]/g, ''))}
                    placeholder="0"
                    placeholderTextColor={palette.placeholder}
                    keyboardType="number-pad"
                    style={styles.amountInput}
                    accessibilityLabel="Số dư ban đầu của nguồn tiền"
                  />
                  <Text style={styles.currencySuffix}>₫</Text>
                </View>
                <Text style={styles.sourceFormHint}>
                  Số dư sẽ tự cập nhật theo các giao dịch được gắn với nguồn này.
                </Text>
              </ScrollView>
              <View style={styles.sourceModalActions}>
                <Pressable
                  onPress={closeSourceModal}
                  style={({ pressed }) => [styles.sourceCancelButton, pressed && styles.pressFeedback]}
                  accessibilityRole="button"
                >
                  <Text style={styles.sourceCancelButtonText}>Hủy</Text>
                </Pressable>
                <Pressable
                  onPress={() => void saveSource()}
                  style={({ pressed }) => [styles.sourceSaveButton, pressed && styles.pressFeedback]}
                  accessibilityRole="button"
                >
                  <Text style={styles.saveButtonText}>
                    {editingSourceId ? 'Lưu thay đổi' : 'Tạo nguồn tiền'}
                  </Text>
                  <MaterialCommunityIcons name="check" size={18} color="#FFFFFF" />
                </Pressable>
              </View>
            </Animated.View>
          </KeyboardAvoidingView>
          {dialog && renderDialog()}
        </View>
      )}
      <Modal
        visible={isBudgetModalVisible}
        transparent
        animationType="none"
        onRequestClose={closeBudgetModal}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.modalRoot}
        >
          <Animated.View style={[styles.modalScrim, { opacity: budgetProgress }]}>
            <Pressable
              style={styles.scrimDismiss}
              onPress={closeBudgetModal}
              accessibilityRole="button"
              accessibilityLabel="Đóng tạo ngân sách"
            />
          </Animated.View>
          <Animated.View style={[
            styles.budgetFormSheet,
            {
              opacity: budgetProgress,
              transform: [{
                translateY: budgetProgress.interpolate({
                  inputRange: [0, 1],
                  outputRange: [48, 0],
                }),
              }],
            },
          ]}>
            <View style={styles.sheetHandle} />
            <View style={styles.sheetHeading}>
              <View>
                <Text style={styles.sheetTitle}>
                  {editingBudgetId ? 'Chỉnh sửa ngân sách' : 'Tạo ngân sách'}
                </Text>
                <Text style={styles.sheetSubtitle}>Chọn danh mục, kỳ hạn và số tiền.</Text>
              </View>
              <Pressable
                onPress={closeBudgetModal}
                style={({ pressed }) => [styles.closeButton, pressed && styles.pressFeedback]}
                accessibilityRole="button"
                accessibilityLabel="Đóng"
              >
                <MaterialCommunityIcons name="close" size={20} color={palette.muted} />
              </Pressable>
            </View>

            <ScrollView
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.budgetFormContent}
            >
              <Text style={styles.inputLabel}>Danh mục chi tiêu</Text>
              <View style={styles.budgetCategoryGrid}>
                {availableCategories.expense.map((item) => (
                  <Pressable
                    key={item.name}
                    onPress={() => setBudgetCategory(item.name)}
                    style={({ pressed }) => [
                      styles.categoryOption,
                      styles.budgetCategoryOption,
                      budgetCategory === item.name && styles.budgetCategoryOptionSelected,
                      pressed && styles.pressFeedback,
                    ]}
                    accessibilityRole="button"
                    accessibilityState={{ selected: budgetCategory === item.name }}
                  >
                    <MaterialCommunityIcons
                      name={item.icon}
                      size={17}
                      color={budgetCategory === item.name ? COLORS.blue : palette.muted}
                    />
                    <Text style={[
                      styles.categoryText,
                      budgetCategory === item.name && styles.budgetCategoryTextSelected,
                    ]}>{item.name}</Text>
                  </Pressable>
                ))}
              </View>

              <Text style={styles.inputLabel}>Kỳ hạn</Text>
              <View style={styles.budgetPeriodOptions}>
                {([
                  ['weekly', 'Hàng tuần'],
                  ['monthly', 'Hàng tháng'],
                  ['yearly', 'Hàng năm'],
                ] as [BudgetPeriod, string][]).map(([period, label]) => (
                  <Pressable
                    key={period}
                    onPress={() => setBudgetPeriod(period)}
                    style={({ pressed }) => [
                      styles.budgetPeriodOption,
                      budgetPeriod === period && styles.budgetPeriodOptionSelected,
                      pressed && styles.pressFeedback,
                    ]}
                    accessibilityRole="button"
                    accessibilityState={{ selected: budgetPeriod === period }}
                  >
                    <Text style={[
                      styles.budgetPeriodText,
                      budgetPeriod === period && styles.budgetPeriodTextSelected,
                    ]}>{label}</Text>
                  </Pressable>
                ))}
              </View>
              <Text style={styles.budgetFormHint}>
                Kỳ hiện tại: {formatBudgetCycle(budgetPeriod)}
              </Text>

              <Text style={styles.inputLabel}>
                Nguồn tiền <Text style={styles.optionalText}>· mặc định tất cả</Text>
              </Text>
              {renderSourceOptions(budgetSourceId, setBudgetSourceId, 'Tất cả nguồn')}

              <Text style={styles.inputLabel}>Hạn mức</Text>
              <View style={styles.amountInputWrap}>
                <TextInput
                  value={budgetAmount ? Number(budgetAmount).toLocaleString('vi-VN') : ''}
                  onChangeText={(value) => setBudgetAmount(value.replace(/[^\d]/g, ''))}
                  placeholder="0"
                  placeholderTextColor={palette.placeholder}
                  keyboardType="number-pad"
                  style={styles.amountInput}
                  accessibilityLabel="Hạn mức ngân sách"
                />
                <Text style={styles.currencySuffix}>₫</Text>
              </View>

              <Pressable
                onPress={saveBudget}
                style={({ pressed }) => [styles.saveButton, pressed && styles.pressFeedback]}
                accessibilityRole="button"
              >
                <Text style={styles.saveButtonText}>
                  {editingBudgetId ? 'Lưu thay đổi' : 'Lưu ngân sách'}
                </Text>
                <MaterialCommunityIcons name="arrow-right" size={19} color="#FFFFFF" />
              </Pressable>
            </ScrollView>
          </Animated.View>
        </KeyboardAvoidingView>
        {dialog && renderDialog()}
      </Modal>
      <Modal
        visible={isGoalModalVisible}
        transparent
        animationType="none"
        onRequestClose={() => {
          if (goalDatePickerRef.current?.isOpen()) {
            goalDatePickerRef.current.close();
          } else {
            closeGoalModal();
          }
        }}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.modalRoot}
        >
          <Animated.View style={[styles.modalScrim, { opacity: goalProgress }]}>
            <Pressable
              style={styles.scrimDismiss}
              onPress={closeGoalModal}
              accessibilityRole="button"
              accessibilityLabel="Đóng tạo mục tiêu"
            />
          </Animated.View>
          <Animated.View style={[
            styles.goalFormSheet,
            {
              opacity: goalProgress,
              transform: [{
                translateY: goalProgress.interpolate({
                  inputRange: [0, 1],
                  outputRange: [48, 0],
                }),
              }],
            },
          ]}>
            <View style={styles.sheetHandle} />
            <View style={styles.sheetHeading}>
              <View>
                <Text style={styles.sheetTitle}>
                  {editingGoalId ? 'Chỉnh sửa mục tiêu' : 'Tạo mục tiêu'}
                </Text>
                <Text style={styles.sheetSubtitle}>Đặt đích đến và thời hạn cho kế hoạch.</Text>
              </View>
              <Pressable
                onPress={closeGoalModal}
                style={({ pressed }) => [styles.closeButton, pressed && styles.pressFeedback]}
                accessibilityRole="button"
                accessibilityLabel="Đóng"
              >
                <MaterialCommunityIcons name="close" size={20} color={palette.muted} />
              </Pressable>
            </View>

            <ScrollView
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.goalFormContent}
            >
              <Text style={styles.inputLabel}>Tên mục tiêu</Text>
              <TextInput
                value={goalTitle}
                onChangeText={setGoalTitle}
                placeholder="Ví dụ: Mua laptop mới"
                placeholderTextColor={palette.placeholder}
                style={styles.goalNameInput}
                maxLength={40}
                returnKeyType="done"
                accessibilityLabel="Tên mục tiêu"
              />

              <Text style={styles.inputLabel}>Ngày đến hạn</Text>
              <Pressable
                onPress={() => goalDatePickerRef.current?.open()}
                style={({ pressed }) => [styles.goalDateButton, pressed && styles.pressFeedback]}
                accessibilityRole="button"
                accessibilityLabel={`Chọn ngày đến hạn, ${GOAL_DUE_DATE_FORMATTER.format(goalDueDate)}`}
              >
                <MaterialCommunityIcons name="calendar-clock-outline" size={19} color={COLORS.blue} />
                <Text style={styles.goalDateButtonText}>
                  {GOAL_DUE_DATE_FORMATTER.format(goalDueDate)}
                </Text>
                <MaterialCommunityIcons name="chevron-down" size={18} color={palette.muted} />
              </Pressable>

              <Text style={styles.inputLabel}>Số tiền cần đạt</Text>
              <View style={styles.amountInputWrap}>
                <TextInput
                  value={goalTargetAmount ? Number(goalTargetAmount).toLocaleString('vi-VN') : ''}
                  onChangeText={(value) => setGoalTargetAmount(value.replace(/[^\d]/g, ''))}
                  placeholder="0"
                  placeholderTextColor={palette.placeholder}
                  keyboardType="number-pad"
                  style={styles.amountInput}
                  accessibilityLabel="Số tiền cần đạt"
                />
                <Text style={styles.currencySuffix}>₫</Text>
              </View>

              <Pressable
                onPress={saveGoal}
                style={({ pressed }) => [styles.saveButton, pressed && styles.pressFeedback]}
                accessibilityRole="button"
              >
                <Text style={styles.saveButtonText}>
                  {editingGoalId ? 'Lưu thay đổi' : 'Tạo mục tiêu'}
                </Text>
                <MaterialCommunityIcons name="arrow-right" size={19} color="#FFFFFF" />
              </Pressable>
            </ScrollView>
          </Animated.View>
        </KeyboardAvoidingView>
        <DatePickerModal
          ref={goalDatePickerRef}
          selectedDate={goalDueDate}
          onSelectDate={setGoalDueDate}
          palette={palette}
          styles={styles}
          allowFutureDates
        />
        {dialog && renderDialog()}
      </Modal>
      <DatePickerModal
        ref={datePickerRef}
        selectedDate={selectedDate}
        onSelectDate={setSelectedDate}
        palette={palette}
        styles={styles}
      />
      {dialog && !isAddVisible && !isBudgetModalVisible && !isSourceModalVisible && renderDialog()}
    </SafeAreaView>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <AppContent />
    </SafeAreaProvider>
  );
}

function createStyles(palette: ThemePalette) {
  return StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: palette.background,
  },
  mainContent: {
    flex: 1,
    backgroundColor: palette.background,
  },
  bottomSafeArea: {
    backgroundColor: palette.surface,
  },
  appHeader: {
    height: 58,
    paddingHorizontal: 22,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: palette.background,
  },
  brand: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },
  brandMark: {
    width: 33,
    height: 33,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.blue,
  },
  brandName: {
    color: palette.text,
    fontSize: 19,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  brandAccent: {
    color: COLORS.blue,
    fontWeight: '600',
  },
  headerAction: {
    width: 38,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 19,
    backgroundColor: palette.surface,
  },
  pressFeedback: {
    opacity: 0.88,
    transform: [{ scale: 0.985 }],
  },
  tabContent: {
    flex: 1,
    width: '100%',
    paddingHorizontal: 22,
    paddingTop: 16,
    paddingBottom: 8,
  },
  screenListScroll: {
    flex: 1,
  },
  screenListContent: {
    flexGrow: 1,
    paddingBottom: 24,
  },
  transactionListViewport: {
    flex: 1,
    minHeight: 0,
  },
  transactionListScrollContent: {
    paddingBottom: 96,
  },
  pageHeading: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 20,
  },
  actionPageHeading: {
    flexDirection: 'column',
    alignItems: 'stretch',
    gap: 12,
  },
  actionPageButton: {
    width: '100%',
    justifyContent: 'center',
  },
  pageHeadingCopy: {
    flex: 1,
    minWidth: 0,
    paddingRight: 10,
  },
  pageTitle: {
    color: palette.text,
    fontSize: 27,
    lineHeight: 34,
    fontWeight: '800',
    letterSpacing: -0.7,
  },
  pageSubtitle: {
    color: palette.muted,
    fontSize: 13,
    marginTop: 3,
    flexShrink: 1,
  },
  budgetAddButton: {
    flexShrink: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 12,
    backgroundColor: COLORS.blue,
  },
  budgetAddButtonText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  sourceAddButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 13,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: COLORS.blue,
  },
  sourceAddButtonText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  sourceOverview: {
    minHeight: 82,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 16,
    marginBottom: 18,
    borderRadius: 20,
    backgroundColor: COLORS.deepBlue,
  },
  sourceOverviewIcon: {
    width: 43,
    height: 43,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 15,
    backgroundColor: 'rgba(255,255,255,0.16)',
  },
  sourceOverviewCopy: {
    flex: 1,
  },
  sourceOverviewTitle: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
  },
  sourceOverviewSubtitle: {
    color: '#C4DCFA',
    fontSize: 11,
    marginTop: 4,
  },
  sourceOverviewBalance: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '800',
    flexShrink: 0,
  },
  budgetOverview: {
    minHeight: 82,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 16,
    marginBottom: 18,
    borderRadius: 20,
    backgroundColor: COLORS.deepBlue,
  },
  budgetOverviewIcon: {
    width: 43,
    height: 43,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 15,
    backgroundColor: 'rgba(255,255,255,0.16)',
  },
  budgetOverviewCopy: {
    flex: 1,
  },
  budgetOverviewTitle: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
  },
  budgetOverviewSubtitle: {
    color: '#C4DCFA',
    fontSize: 11,
    marginTop: 4,
  },
  budgetOverviewCount: {
    color: '#FFFFFF',
    fontSize: 24,
    fontWeight: '800',
  },
  budgetEmptyCard: {
    minHeight: 245,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
    paddingVertical: 24,
    borderRadius: 20,
    backgroundColor: palette.surface,
  },
  budgetCards: {
    gap: 12,
    paddingBottom: 20,
  },
  sourceEmptyCard: {
    minHeight: 245,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
    paddingVertical: 24,
    borderRadius: 20,
    backgroundColor: palette.surface,
  },
  sourceCards: {
    gap: 12,
    paddingBottom: 20,
  },
  sourceCard: {
    padding: 15,
    borderWidth: 1,
    borderColor: palette.border,
    borderRadius: 19,
    backgroundColor: palette.surface,
    shadowColor: palette.shadow,
    shadowOpacity: 0.035,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
    elevation: 1,
  },
  sourceCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  sourceIcon: {
    width: 39,
    height: 39,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 13,
  },
  sourceInfo: {
    flex: 1,
    minWidth: 0,
  },
  sourceName: {
    color: palette.text,
    fontSize: 14,
    fontWeight: '800',
  },
  sourceTypeLabel: {
    color: palette.muted,
    fontSize: 11,
    marginTop: 3,
  },
  sourceActionButton: {
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 11,
    backgroundColor: palette.chipSurface,
  },
  sourceBalanceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingTop: 13,
    marginTop: 13,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: palette.border,
  },
  sourceBalanceLabel: {
    color: palette.text,
    fontSize: 11,
    fontWeight: '700',
  },
  sourceOpeningBalance: {
    color: palette.muted,
    fontSize: 10,
    marginTop: 4,
  },
  sourceBalance: {
    color: COLORS.blue,
    fontSize: 15,
    fontWeight: '800',
    flexShrink: 0,
  },
  budgetCard: {
    padding: 15,
    borderWidth: 1,
    borderColor: palette.border,
    borderRadius: 19,
    backgroundColor: palette.surface,
    shadowColor: palette.shadow,
    shadowOpacity: 0.035,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
    elevation: 1,
  },
  budgetCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  budgetCategoryIcon: {
    width: 42,
    height: 42,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 14,
  },
  budgetCategoryInfo: {
    flex: 1,
    minWidth: 0,
  },
  budgetCategoryName: {
    color: palette.text,
    fontSize: 14,
    fontWeight: '800',
  },
  budgetCycleLabel: {
    color: palette.muted,
    fontSize: 10,
    marginTop: 4,
    textTransform: 'capitalize',
  },
  budgetEditButton: {
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 11,
    backgroundColor: palette.closeSurface,
  },
  budgetAmounts: {
    flexDirection: 'row',
    alignItems: 'baseline',
    marginTop: 16,
  },
  budgetSpent: {
    color: palette.text,
    fontSize: 17,
    fontWeight: '800',
  },
  budgetLimit: {
    color: palette.muted,
    fontSize: 12,
    marginLeft: 5,
  },
  budgetProgressTrack: {
    height: 7,
    overflow: 'hidden',
    marginTop: 10,
    borderRadius: 5,
    backgroundColor: palette.surfaceMuted,
  },
  budgetProgressFill: {
    height: '100%',
    borderRadius: 5,
  },
  budgetFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 9,
  },
  budgetProgressLabel: {
    color: palette.muted,
    fontSize: 10,
    fontWeight: '600',
  },
  budgetRemaining: {
    color: COLORS.green,
    fontSize: 10,
    fontWeight: '700',
  },
  budgetOverLimit: {
    color: COLORS.red,
  },
  goalAddButton: {
    flexShrink: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 12,
    backgroundColor: COLORS.blue,
  },
  goalAddButtonText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  goalOverview: {
    minHeight: 82,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 16,
    marginBottom: 18,
    borderRadius: 20,
    backgroundColor: COLORS.deepBlue,
  },
  goalOverviewIcon: {
    width: 43,
    height: 43,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 15,
    backgroundColor: 'rgba(255,255,255,0.16)',
  },
  goalOverviewCopy: {
    flex: 1,
  },
  goalOverviewTitle: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
  },
  goalOverviewSubtitle: {
    color: '#C4DCFA',
    fontSize: 11,
    marginTop: 4,
  },
  goalOverviewCount: {
    color: '#FFFFFF',
    fontSize: 24,
    fontWeight: '800',
  },
  goalEmptyCard: {
    minHeight: 245,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
    paddingVertical: 24,
    borderRadius: 20,
    backgroundColor: palette.surface,
  },
  goalCards: {
    gap: 12,
    paddingBottom: 20,
  },
  goalCard: {
    padding: 15,
    borderWidth: 1,
    borderColor: palette.border,
    borderRadius: 19,
    backgroundColor: palette.surface,
    shadowColor: palette.shadow,
    shadowOpacity: 0.035,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
    elevation: 1,
  },
  goalCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  goalIcon: {
    width: 42,
    height: 42,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 14,
  },
  goalTitleInfo: {
    flex: 1,
    minWidth: 0,
  },
  goalTitle: {
    color: palette.text,
    fontSize: 14,
    fontWeight: '800',
  },
  goalDueDateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 4,
  },
  goalDueDate: {
    color: palette.muted,
    fontSize: 10,
  },
  goalLinkedTransactions: {
    color: COLORS.blue,
    fontSize: 10,
    fontWeight: '700',
    marginTop: 6,
  },
  goalAmounts: {
    flexDirection: 'row',
    alignItems: 'baseline',
    marginTop: 16,
  },
  goalSavedAmount: {
    color: palette.text,
    fontSize: 17,
    fontWeight: '800',
  },
  goalTargetAmount: {
    color: palette.muted,
    fontSize: 12,
    marginLeft: 5,
  },
  goalCardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
    marginTop: 9,
  },
  goalStatus: {
    flex: 1,
    color: palette.muted,
    fontSize: 10,
    fontWeight: '700',
    textAlign: 'right',
  },
  goalComplete: {
    color: COLORS.green,
  },
  dateBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 12,
    backgroundColor: palette.surface,
  },
  dateBadgeText: {
    color: COLORS.blue,
    fontSize: 12,
    fontWeight: '700',
  },
  summaryCard: {
    overflow: 'hidden',
    backgroundColor: COLORS.deepBlue,
    borderRadius: 23,
    padding: 19,
    marginBottom: 26,
  },
  summaryGlow: {
    position: 'absolute',
    width: 190,
    height: 190,
    borderRadius: 100,
    backgroundColor: 'rgba(255,255,255,0.055)',
    top: -110,
    right: -44,
  },
  summaryTopline: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  summaryEyebrow: {
    color: '#C4DCFA',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1.05,
  },
  summaryAmount: {
    color: '#FFFFFF',
    fontSize: 25,
    fontWeight: '800',
    letterSpacing: -0.5,
    marginTop: 7,
  },
  summaryIcon: {
    width: 39,
    height: 39,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.15)',
  },
  summaryDivider: {
    height: 1,
    backgroundColor: 'rgba(255,255,255,0.18)',
    marginTop: 17,
    marginBottom: 13,
  },
  summaryBreakdown: {
    flexDirection: 'row',
  },
  summaryItem: {
    flex: 1,
  },
  summaryLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  summaryDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  summaryLabel: {
    color: '#C4DCFA',
    fontSize: 11,
  },
  summaryValue: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
    marginTop: 5,
  },
  summaryValueIncome: {
    color: '#A2F0D4',
  },
  summaryValueExpense: {
    color: '#FFC1C4',
  },
  listHeading: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  sectionTitle: {
    color: palette.text,
    fontSize: 18,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  sectionSubtitle: {
    color: palette.muted,
    fontSize: 12,
    textTransform: 'capitalize',
    marginTop: 4,
  },
  transactionCount: {
    color: palette.muted,
    fontSize: 11,
    paddingBottom: 2,
  },
  filterBar: {
    flexDirection: 'row',
    padding: 4,
    borderRadius: 14,
    backgroundColor: palette.surfaceMuted,
    marginBottom: 13,
  },
  filterOption: {
    flex: 1,
    minHeight: 34,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterOptionActive: {
    backgroundColor: palette.surface,
    shadowColor: palette.selectedShadow,
    shadowOpacity: 0.06,
    shadowRadius: 5,
    shadowOffset: { width: 0, height: 2 },
    elevation: 1,
  },
  filterText: {
    color: palette.muted,
    fontSize: 12,
    fontWeight: '600',
  },
  filterTextActive: {
    color: COLORS.blue,
    fontWeight: '700',
  },
  filterTextExpense: {
    color: COLORS.red,
  },
  filterTextIncome: {
    color: COLORS.green,
  },
  transactionList: {
    backgroundColor: palette.surface,
    borderRadius: 19,
    paddingHorizontal: 14,
    paddingVertical: 2,
    shadowColor: palette.shadow,
    shadowOpacity: 0.035,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 1,
  },
  transactionRow: {
    minHeight: 72,
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: palette.rowBorder,
    gap: 11,
  },
  transactionRowLast: {
    borderBottomWidth: 0,
  },
  transactionIcon: {
    width: 43,
    height: 43,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  incomeIcon: {
    backgroundColor: palette.incomeIcon,
  },
  expenseIcon: {
    backgroundColor: palette.expenseSoft,
  },
  transactionInfo: {
    flex: 1,
    minWidth: 0,
  },
  transactionTitle: {
    color: palette.text,
    fontSize: 13,
    fontWeight: '700',
  },
  transactionMeta: {
    color: palette.muted,
    fontSize: 11,
    marginTop: 5,
  },
  transactionAmount: {
    fontSize: 12,
    fontWeight: '700',
  },
  incomeText: {
    color: COLORS.green,
  },
  expenseText: {
    color: COLORS.red,
  },
  loadingState: {
    minHeight: 150,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  emptyState: {
    minHeight: 195,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 25,
    backgroundColor: palette.surface,
    borderRadius: 19,
  },
  emptyIcon: {
    width: 53,
    height: 53,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: palette.paleBlue,
    marginBottom: 12,
  },
  emptyTitle: {
    color: palette.text,
    fontSize: 14,
    fontWeight: '700',
  },
  emptyCaption: {
    color: palette.muted,
    fontSize: 12,
    textAlign: 'center',
    lineHeight: 18,
    marginTop: 5,
  },
  fab: {
    position: 'absolute',
    right: 22,
    bottom: 83,
    width: 56,
    height: 56,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 28,
    overflow: 'hidden',
    backgroundColor: COLORS.blue,
    shadowColor: COLORS.blue,
    shadowOpacity: 0.3,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 5 },
    elevation: 6,
  },
  bottomBar: {
    minHeight: 66,
    paddingHorizontal: 12,
    paddingTop: 9,
    paddingBottom: Platform.OS === 'android' ? 8 : 3,
    flexDirection: 'row',
    justifyContent: 'space-around',
    backgroundColor: palette.surface,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: palette.bottomBorder,
  },
  navItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    borderRadius: 14,
  },
  navItemActive: {
    backgroundColor: palette.paleBlue,
  },
  navItemPressed: {
    opacity: 0.72,
    transform: [{ scale: 0.94 }],
  },
  navLabel: {
    color: palette.inactiveNav,
    fontSize: 10,
    fontWeight: '600',
  },
  navLabelActive: {
    color: COLORS.blue,
    fontWeight: '700',
  },
  modalRoot: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  transactionModalOverlay: {
    ...StyleSheet.absoluteFill,
    zIndex: 5,
    elevation: 5,
  },
  sourceModalOverlay: {
    ...StyleSheet.absoluteFill,
    zIndex: 8,
    elevation: 8,
  },
  modalScrim: {
    ...StyleSheet.absoluteFill,
    backgroundColor: palette.modalScrim,
  },
  scrimDismiss: {
    ...StyleSheet.absoluteFill,
  },
  sheet: {
    maxHeight: '91%',
    paddingTop: 10,
    paddingHorizontal: 22,
    paddingBottom: Platform.OS === 'android' ? 10 : 24,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    backgroundColor: palette.surface,
  },
  budgetFormSheet: {
    maxHeight: '88%',
    paddingTop: 10,
    paddingHorizontal: 22,
    paddingBottom: Platform.OS === 'android' ? 10 : 24,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    backgroundColor: palette.surface,
  },
  goalFormSheet: {
    maxHeight: '91%',
    paddingTop: 10,
    paddingHorizontal: 22,
    paddingBottom: Platform.OS === 'android' ? 10 : 24,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    backgroundColor: palette.surface,
  },
  sourceSheet: {
    maxHeight: '86%',
  },
  sheetHandle: {
    width: 38,
    height: 4,
    alignSelf: 'center',
    borderRadius: 2,
    backgroundColor: palette.border,
    marginBottom: 19,
  },
  sheetHeading: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 17,
  },
  sheetTitle: {
    color: palette.text,
    fontSize: 21,
    fontWeight: '800',
  },
  sheetSubtitle: {
    color: palette.muted,
    fontSize: 12,
    marginTop: 4,
  },
  closeButton: {
    width: 35,
    height: 35,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
    backgroundColor: palette.closeSurface,
  },
  sheetContent: {
    paddingBottom: 8,
  },
  budgetFormContent: {
    paddingBottom: 10,
  },
  goalFormContent: {
    paddingBottom: 10,
  },
  typeSwitch: {
    flexDirection: 'row',
    gap: 9,
    marginBottom: 17,
  },
  typeOption: {
    flex: 1,
    height: 43,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    borderRadius: 13,
    backgroundColor: palette.chipSurface,
  },
  typeOptionExpense: {
    backgroundColor: COLORS.red,
  },
  typeOptionIncome: {
    backgroundColor: COLORS.green,
  },
  typeOptionText: {
    color: palette.muted,
    fontSize: 13,
    fontWeight: '700',
  },
  typeOptionTextActive: {
    color: '#FFFFFF',
  },
  inputLabel: {
    color: palette.text,
    fontSize: 12,
    fontWeight: '700',
    marginBottom: 8,
  },
  sourceOptions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 16,
  },
  sourceOption: {
    minHeight: 38,
    maxWidth: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    borderWidth: 1,
    borderColor: palette.border,
    borderRadius: 11,
    backgroundColor: palette.surface,
  },
  sourceOptionSelected: {
    borderColor: palette.primaryBorder,
    backgroundColor: palette.paleBlue,
  },
  sourceOptionText: {
    maxWidth: 180,
    color: palette.muted,
    fontSize: 11,
    fontWeight: '600',
  },
  sourceOptionTextSelected: {
    color: COLORS.blue,
    fontWeight: '700',
  },
  sourcePickerHint: {
    color: palette.muted,
    fontSize: 11,
    lineHeight: 16,
    marginTop: -7,
    marginBottom: 15,
  },
  createSourceInline: {
    minHeight: 42,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: palette.primaryBorder,
    borderRadius: 12,
    backgroundColor: palette.paleBlue,
    marginBottom: 16,
  },
  createSourceInlineText: {
    color: COLORS.blue,
    fontSize: 12,
    fontWeight: '700',
  },
  goalLinkOptions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 16,
  },
  goalLinkOption: {
    minHeight: 38,
    maxWidth: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    borderWidth: 1,
    borderColor: palette.border,
    borderRadius: 11,
    backgroundColor: palette.surface,
  },
  goalLinkOptionSelected: {
    borderColor: palette.primaryBorder,
    backgroundColor: palette.paleBlue,
  },
  goalLinkOptionText: {
    maxWidth: 180,
    color: palette.muted,
    fontSize: 11,
    fontWeight: '600',
  },
  goalLinkOptionTextSelected: {
    color: COLORS.blue,
    fontWeight: '700',
  },
  goalLinkHint: {
    color: palette.muted,
    fontSize: 11,
    lineHeight: 16,
    marginTop: -7,
    marginBottom: 15,
  },
  amountInputWrap: {
    height: 58,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: palette.border,
    borderRadius: 14,
    paddingHorizontal: 15,
    marginBottom: 16,
  },
  amountInput: {
    flex: 1,
    color: palette.text,
    fontSize: 22,
    fontWeight: '700',
    paddingVertical: 0,
  },
  currencySuffix: {
    color: palette.muted,
    fontSize: 16,
    fontWeight: '700',
  },
  categoryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 16,
  },
  categoryOption: {
    minWidth: '30%',
    height: 38,
    flexGrow: 1,
    flexBasis: '30%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingHorizontal: 6,
    borderWidth: 1,
    borderColor: palette.border,
    borderRadius: 11,
    backgroundColor: palette.surface,
  },
  budgetCategoryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 17,
  },
  budgetCategoryOption: {
    minWidth: '30%',
    flexBasis: '30%',
  },
  budgetCategoryOptionSelected: {
    borderColor: palette.primaryBorder,
    backgroundColor: palette.paleBlue,
  },
  budgetCategoryTextSelected: {
    color: COLORS.blue,
    fontWeight: '700',
  },
  budgetPeriodOptions: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 5,
  },
  budgetPeriodOption: {
    flex: 1,
    minHeight: 40,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 5,
    borderWidth: 1,
    borderColor: palette.border,
    borderRadius: 12,
    backgroundColor: palette.surface,
  },
  budgetPeriodOptionSelected: {
    borderColor: palette.primaryBorder,
    backgroundColor: palette.paleBlue,
  },
  budgetPeriodText: {
    color: palette.muted,
    fontSize: 11,
    fontWeight: '600',
  },
  budgetPeriodTextSelected: {
    color: COLORS.blue,
    fontWeight: '800',
  },
  budgetFormHint: {
    color: palette.muted,
    fontSize: 11,
    marginBottom: 16,
    textTransform: 'capitalize',
  },
  goalNameInput: {
    height: 50,
    paddingHorizontal: 14,
    marginBottom: 17,
    borderWidth: 1,
    borderColor: palette.border,
    borderRadius: 13,
    backgroundColor: palette.surface,
    color: palette.text,
    fontSize: 14,
  },
  goalDateButton: {
    minHeight: 50,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    marginBottom: 17,
    borderWidth: 1,
    borderColor: palette.border,
    borderRadius: 13,
    backgroundColor: palette.surface,
  },
  goalDateButtonText: {
    flex: 1,
    color: palette.text,
    fontSize: 13,
    fontWeight: '600',
    textTransform: 'capitalize',
  },
  categoryOptionExpense: {
    borderColor: palette.expenseBorder,
    backgroundColor: palette.expenseSoft,
  },
  categoryOptionIncome: {
    borderColor: palette.incomeBorder,
    backgroundColor: palette.incomeSoft,
  },
  categoryTextExpense: {
    color: COLORS.red,
    fontWeight: '700',
  },
  categoryTextIncome: {
    color: COLORS.green,
    fontWeight: '700',
  },
  addCategoryOption: {
    minWidth: '45%',
    minHeight: 38,
    flexGrow: 1,
    flexBasis: '48%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingHorizontal: 6,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: palette.primaryBorder,
    borderRadius: 11,
    backgroundColor: palette.primarySoft,
  },
  addCategoryText: {
    color: COLORS.blue,
    fontSize: 11,
    fontWeight: '700',
  },
  categoryModalOverlay: {
    ...StyleSheet.absoluteFill,
    zIndex: 2,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 22,
  },
  categoryModalScrim: {
    ...StyleSheet.absoluteFill,
    backgroundColor: palette.categoryScrim,
  },
  dialogOverlay: {
    ...StyleSheet.absoluteFill,
    zIndex: 5,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  dialogScrim: {
    ...StyleSheet.absoluteFill,
    backgroundColor: palette.categoryScrim,
  },
  dialogCard: {
    width: '100%',
    maxWidth: 360,
    alignItems: 'center',
    padding: 22,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: palette.border,
    backgroundColor: palette.surface,
    shadowColor: palette.shadow,
    shadowOpacity: 0.2,
    shadowRadius: 22,
    shadowOffset: { width: 0, height: 9 },
    elevation: 14,
  },
  dialogIcon: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 17,
    backgroundColor: palette.primarySoft,
    marginBottom: 13,
  },
  dialogTitle: {
    color: palette.text,
    fontSize: 17,
    fontWeight: '800',
    textAlign: 'center',
  },
  dialogMessage: {
    color: palette.muted,
    fontSize: 13,
    lineHeight: 19,
    textAlign: 'center',
    marginTop: 7,
    marginBottom: 18,
  },
  dialogButton: {
    width: '100%',
    height: 46,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 14,
    backgroundColor: COLORS.blue,
  },
  dialogButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  dialogActions: {
    width: '100%',
    flexDirection: 'row',
    gap: 9,
  },
  dialogCancelButton: {
    flex: 1,
    height: 46,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 14,
    backgroundColor: palette.cancelSurface,
  },
  dialogCancelText: {
    color: palette.muted,
    fontSize: 14,
    fontWeight: '700',
  },
  dialogConfirmButton: {
    flex: 1.25,
    height: 46,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 14,
    backgroundColor: COLORS.red,
  },
  dialogConfirmText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  categoryModal: {
    width: '100%',
    maxWidth: 420,
    maxHeight: '82%',
    padding: 20,
    borderRadius: 22,
    backgroundColor: palette.surface,
    shadowColor: palette.shadow,
    shadowOpacity: 0.18,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 8 },
    elevation: 12,
  },
  dateModalOverlay: {
    ...StyleSheet.absoluteFill,
    zIndex: 4,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 22,
  },
  dateModalScrim: {
    ...StyleSheet.absoluteFill,
    backgroundColor: palette.categoryScrim,
  },
  dateModal: {
    width: '100%',
    maxWidth: 420,
    padding: 20,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: palette.border,
    backgroundColor: palette.surface,
    shadowColor: palette.shadow,
    shadowOpacity: 0.18,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 8 },
    elevation: 12,
  },
  calendarHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  calendarMonthButton: {
    width: 38,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
    backgroundColor: palette.closeSurface,
  },
  calendarMonthButtonDisabled: {
    opacity: 0.45,
  },
  calendarMonthTitle: {
    color: palette.text,
    fontSize: 15,
    fontWeight: '700',
    textTransform: 'capitalize',
  },
  calendarGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  calendarCell: {
    width: '14.285%',
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  calendarWeekday: {
    color: palette.muted,
    fontSize: 11,
    fontWeight: '700',
  },
  calendarDay: {
    borderRadius: 14,
  },
  calendarDaySelected: {
    backgroundColor: COLORS.blue,
  },
  calendarDayText: {
    color: palette.text,
    fontSize: 13,
    fontWeight: '600',
  },
  calendarDayTextOutside: {
    color: palette.placeholder,
    fontWeight: '400',
  },
  calendarDayTextDisabled: {
    color: palette.border,
  },
  calendarDayTextSelected: {
    color: '#FFFFFF',
    fontWeight: '800',
  },
  categoryModalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 18,
  },
  categoryModalTitle: {
    color: palette.text,
    fontSize: 20,
    fontWeight: '800',
  },
  categoryModalSubtitle: {
    color: palette.muted,
    fontSize: 12,
    marginTop: 4,
  },
  categoryNameInput: {
    width: '100%',
    height: 46,
    color: palette.text,
    fontSize: 13,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: palette.border,
    borderRadius: 11,
    marginBottom: 16,
  },
  categoryPickerLabel: {
    color: palette.text,
    fontSize: 11,
    fontWeight: '700',
    marginBottom: 9,
  },
  categoryIconScroll: {
    flexGrow: 0,
    maxHeight: 230,
    marginBottom: 17,
  },
  categoryIconGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'flex-start',
    gap: 8,
  },
  categoryIconOption: {
    width: 38,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 11,
    borderWidth: 1,
    borderColor: palette.border,
    backgroundColor: palette.surface,
  },
  categoryIconOptionExpense: {
    borderColor: palette.expenseBorder,
    backgroundColor: palette.expenseSoft,
  },
  categoryIconOptionIncome: {
    borderColor: palette.incomeBorder,
    backgroundColor: palette.incomeSoft,
  },
  categoryModalActions: {
    flexDirection: 'row',
    gap: 9,
  },
  categoryCancelButton: {
    minWidth: 76,
    height: 46,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 13,
    backgroundColor: palette.cancelSurface,
  },
  categoryCancelText: {
    color: palette.muted,
    fontSize: 13,
    fontWeight: '700',
  },
  categorySaveButton: {
    flex: 1,
    height: 46,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    borderRadius: 13,
    backgroundColor: COLORS.red,
  },
  categoryText: {
    color: palette.muted,
    fontSize: 11,
    fontWeight: '600',
  },
  optionalText: {
    color: '#A0ACBB',
    fontSize: 11,
    fontWeight: '400',
  },
  noteInput: {
    height: 46,
    color: palette.text,
    fontSize: 13,
    paddingHorizontal: 13,
    borderWidth: 1,
    borderColor: palette.border,
    borderRadius: 12,
    marginBottom: 17,
  },
  saveButton: {
    height: 49,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: 14,
    backgroundColor: COLORS.red,
  },
  sourceTypeGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 16,
  },
  sourceTypeOption: {
    minHeight: 39,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    borderWidth: 1,
    borderColor: palette.border,
    borderRadius: 11,
    backgroundColor: palette.surface,
  },
  sourceTypeOptionActive: {
    borderColor: palette.primaryBorder,
    backgroundColor: palette.paleBlue,
  },
  sourceTypeOptionText: {
    color: palette.muted,
    fontSize: 11,
    fontWeight: '600',
  },
  sourceTypeOptionTextActive: {
    color: COLORS.blue,
    fontWeight: '700',
  },
  sourceFormHint: {
    color: palette.muted,
    fontSize: 11,
    lineHeight: 16,
    marginTop: -7,
    marginBottom: 10,
  },
  sourceModalActions: {
    flexDirection: 'row',
    gap: 9,
    paddingTop: 10,
    backgroundColor: palette.surface,
  },
  sourceCancelButton: {
    width: 84,
    height: 49,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 14,
    backgroundColor: palette.cancelSurface,
  },
  sourceCancelButtonText: {
    color: palette.muted,
    fontSize: 13,
    fontWeight: '700',
  },
  sourceSaveButton: {
    flex: 1,
    height: 49,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: 14,
    backgroundColor: COLORS.blue,
  },
  saveButtonIncome: {
    backgroundColor: COLORS.green,
  },
  saveButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  transactionFormActions: {
    flexDirection: 'row',
    gap: 9,
  },
  transactionFormAction: {
    flex: 1,
    minWidth: 0,
  },
  transactionDeleteFormButton: {
    minHeight: 49,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    borderWidth: 1,
    borderColor: palette.expenseBorder,
    borderRadius: 13,
    backgroundColor: palette.expenseSoft,
  },
  transactionDeleteFormText: {
    color: COLORS.red,
    fontSize: 13,
    fontWeight: '700',
  },
  });
}
