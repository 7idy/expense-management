import AsyncStorage from '@react-native-async-storage/async-storage';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

type TransactionType = 'expense' | 'income';
type FilterType = 'all' | TransactionType;

type Transaction = {
  id: string;
  title: string;
  category: string;
  icon: keyof typeof MaterialCommunityIcons.glyphMap;
  amount: number;
  type: TransactionType;
  time: string;
  date: string;
};

const STORAGE_KEY = '@tidy-money/transactions';
const COLORS = {
  blue: '#2878E5',
  deepBlue: '#1763C6',
  ink: '#172B4D',
  muted: '#8291A8',
  paleBlue: '#EAF3FF',
  background: '#F5F8FC',
  green: '#27A878',
  red: '#E46B70',
};

const categories: Record<TransactionType, Array<{ name: string; icon: Transaction['icon'] }>> = {
  expense: [
    { name: 'Ăn uống', icon: 'food-fork-drink' },
    { name: 'Di chuyển', icon: 'car-outline' },
    { name: 'Mua sắm', icon: 'shopping-outline' },
    { name: 'Nhà cửa', icon: 'home-outline' },
    { name: 'Sức khỏe', icon: 'heart-pulse' },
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

function formatMoney(value: number) {
  return `${new Intl.NumberFormat('vi-VN').format(value)} ₫`;
}

function formatTodayLabel() {
  return new Intl.DateTimeFormat('vi-VN', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }).format(new Date());
}

export default function App() {
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [filter, setFilter] = useState<FilterType>('all');
  const [isAddVisible, setIsAddVisible] = useState(false);
  const [transactionType, setTransactionType] = useState<TransactionType>('expense');
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [category, setCategory] = useState(categories.expense[0].name);

  useEffect(() => {
    let isMounted = true;

    async function loadTransactions() {
      try {
        const saved = await AsyncStorage.getItem(STORAGE_KEY);
        const loadedTransactions = saved ? JSON.parse(saved) as Transaction[] : [];
        if (!Array.isArray(loadedTransactions)) {
          throw new Error('Dữ liệu giao dịch không đúng định dạng.');
        }
        if (isMounted) setTransactions(loadedTransactions);
      } catch (error) {
        console.error('Không thể tải lịch sử giao dịch:', error);
        if (isMounted) {
          Alert.alert('Không thể tải dữ liệu', 'Lịch sử giao dịch chưa thể được mở. Vui lòng thử lại.');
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

  const todayTransactions = useMemo(
    () => transactions.filter((transaction) => transaction.date === getLocalDate()),
    [transactions],
  );
  const visibleTransactions = useMemo(() => {
    const filtered = filter === 'all'
      ? todayTransactions
      : todayTransactions.filter((transaction) => transaction.type === filter);
    return [...filtered].sort((a, b) => b.time.localeCompare(a.time));
  }, [filter, todayTransactions]);
  const totals = useMemo(() => {
    return todayTransactions.reduce(
      (result, transaction) => {
        result[transaction.type] += transaction.amount;
        return result;
      },
      { income: 0, expense: 0 },
    );
  }, [todayTransactions]);

  function openAddForm(type: TransactionType = 'expense') {
    setTransactionType(type);
    setCategory(categories[type][0].name);
    setAmount('');
    setNote('');
    setIsAddVisible(true);
  }

  async function saveTransaction() {
    const parsedAmount = Number(amount.replace(/[^\d]/g, ''));
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      Alert.alert('Số tiền chưa hợp lệ', 'Bạn hãy nhập số tiền lớn hơn 0 nhé.');
      return;
    }

    const selectedCategory = categories[transactionType].find((item) => item.name === category)
      ?? categories[transactionType][0];
    const now = new Date();
    const transaction: Transaction = {
      id: `${now.getTime()}`,
      title: note.trim() || selectedCategory.name,
      category: selectedCategory.name,
      icon: selectedCategory.icon,
      amount: parsedAmount,
      type: transactionType,
      time: `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`,
      date: getLocalDate(now),
    };
    const updatedTransactions = [...transactions, transaction];

    try {
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(updatedTransactions));
      setTransactions(updatedTransactions);
      setIsAddVisible(false);
    } catch (error) {
      console.error('Không thể lưu giao dịch:', error);
      Alert.alert('Chưa lưu được giao dịch', 'Vui lòng thử lưu lại một lần nữa.');
    }
  }

  const todayLabel = formatTodayLabel();

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      <StatusBar style="dark" />
      <View style={styles.appHeader}>
        <View style={styles.brand}>
          <View style={styles.brandMark}>
            <MaterialCommunityIcons name="wallet-plus-outline" size={20} color="#FFFFFF" />
          </View>
          <Text style={styles.brandName}>tidy<Text style={styles.brandAccent}> money</Text></Text>
        </View>
        <View style={styles.headerAction}>
          <MaterialCommunityIcons name="bell-outline" size={21} color={COLORS.ink} />
          <View style={styles.notificationDot} />
        </View>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.pageHeading}>
          <View>
            <Text style={styles.pageTitle}>Giao dịch</Text>
            <Text style={styles.pageSubtitle}>Cùng tidy chăm chút từng khoản nhỏ.</Text>
          </View>
          <View style={styles.dateBadge}>
            <MaterialCommunityIcons name="calendar-blank-outline" size={15} color={COLORS.blue} />
            <Text style={styles.dateBadgeText}>Hôm nay</Text>
          </View>
        </View>

        <View style={styles.summaryCard}>
          <View style={styles.summaryGlow} />
          <View style={styles.summaryTopline}>
            <View>
              <Text style={styles.summaryEyebrow}>CÒN LẠI HÔM NAY</Text>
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
              <Text style={styles.summaryValue}>+ {formatMoney(totals.income)}</Text>
            </View>
            <View style={styles.summaryItem}>
              <View style={styles.summaryLabelRow}>
                <View style={[styles.summaryDot, { backgroundColor: '#FFB0B4' }]} />
                <Text style={styles.summaryLabel}>Chi tiêu</Text>
              </View>
              <Text style={styles.summaryValue}>− {formatMoney(totals.expense)}</Text>
            </View>
          </View>
        </View>

        <View style={styles.listHeading}>
          <View>
            <Text style={styles.sectionTitle}>Lịch sử hôm nay</Text>
            <Text style={styles.sectionSubtitle}>{todayLabel}</Text>
          </View>
          <Text style={styles.transactionCount}>{todayTransactions.length} giao dịch</Text>
        </View>

        <View style={styles.filterBar}>
          {([
            ['all', 'Tất cả'],
            ['expense', 'Chi tiêu'],
            ['income', 'Thu nhập'],
          ] as Array<[FilterType, string]>).map(([value, label]) => (
            <Pressable
              key={value}
              onPress={() => setFilter(value)}
              style={[styles.filterOption, filter === value && styles.filterOptionActive]}
              accessibilityRole="button"
              accessibilityState={{ selected: filter === value }}
            >
              <Text style={[styles.filterText, filter === value && styles.filterTextActive]}>
                {label}
              </Text>
            </Pressable>
          ))}
        </View>

        {isLoading ? (
          <View style={styles.loadingState}>
            <ActivityIndicator color={COLORS.blue} />
            <Text style={styles.emptyCaption}>Đang tải giao dịch...</Text>
          </View>
        ) : visibleTransactions.length > 0 ? (
          <View style={styles.transactionList}>
            {visibleTransactions.map((transaction, index) => (
              <View
                key={transaction.id}
                style={[
                  styles.transactionRow,
                  index === visibleTransactions.length - 1 && styles.transactionRowLast,
                ]}
              >
                <View style={[
                  styles.transactionIcon,
                  transaction.type === 'income' ? styles.incomeIcon : styles.expenseIcon,
                ]}>
                  <MaterialCommunityIcons
                    name={transaction.icon}
                    size={21}
                    color={transaction.type === 'income' ? COLORS.green : COLORS.blue}
                  />
                </View>
                <View style={styles.transactionInfo}>
                  <Text style={styles.transactionTitle} numberOfLines={1}>{transaction.title}</Text>
                  <Text style={styles.transactionMeta}>{transaction.category} · {transaction.time}</Text>
                </View>
                <Text style={[
                  styles.transactionAmount,
                  transaction.type === 'income' ? styles.incomeText : styles.expenseText,
                ]}>
                  {transaction.type === 'income' ? '+' : '−'}{formatMoney(transaction.amount)}
                </Text>
              </View>
            ))}
          </View>
        ) : (
          <View style={styles.emptyState}>
            <View style={styles.emptyIcon}>
              <MaterialCommunityIcons name="receipt-text-outline" size={27} color={COLORS.blue} />
            </View>
            <Text style={styles.emptyTitle}>Chưa có giao dịch nào</Text>
            <Text style={styles.emptyCaption}>Thêm khoản thu hoặc chi đầu tiên của bạn nhé.</Text>
          </View>
        )}
      </ScrollView>

      <Pressable
        onPress={() => openAddForm()}
        style={styles.fab}
        accessibilityRole="button"
        accessibilityLabel="Thêm giao dịch"
        android_ripple={{ color: '#5D9DF1', borderless: true }}
      >
        <MaterialCommunityIcons name="plus" size={27} color="#FFFFFF" />
        <Text style={styles.fabText}>Thêm giao dịch</Text>
      </Pressable>

      <View style={styles.bottomBar}>
        {[
          { label: 'Tổng quan', icon: 'view-dashboard-outline' as const },
          { label: 'Giao dịch', icon: 'swap-horizontal' as const },
          { label: 'Ngân sách', icon: 'chart-box-outline' as const },
          { label: 'Cá nhân', icon: 'account-circle-outline' as const },
        ].map((item, index) => (
          <Pressable
            key={item.label}
            style={styles.navItem}
            disabled={index !== 1}
            accessibilityRole="button"
            accessibilityState={{ selected: index === 1, disabled: index !== 1 }}
            android_ripple={{ color: '#EFF5FC', borderless: true }}
          >
            <MaterialCommunityIcons
              name={item.icon}
              size={21}
              color={index === 1 ? COLORS.blue : '#9AA8BA'}
            />
            <Text style={[styles.navLabel, index === 1 && styles.navLabelActive]}>{item.label}</Text>
          </Pressable>
        ))}
      </View>

      <Modal
        visible={isAddVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setIsAddVisible(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.modalRoot}
        >
          <Pressable style={styles.modalScrim} onPress={() => setIsAddVisible(false)} />
          <View style={styles.sheet}>
            <View style={styles.sheetHandle} />
            <View style={styles.sheetHeading}>
              <View>
                <Text style={styles.sheetTitle}>Thêm giao dịch</Text>
                <Text style={styles.sheetSubtitle}>Ghi lại để bạn luôn an tâm nhé.</Text>
              </View>
              <Pressable
                onPress={() => setIsAddVisible(false)}
                style={styles.closeButton}
                accessibilityRole="button"
                accessibilityLabel="Đóng"
              >
                <MaterialCommunityIcons name="close" size={20} color={COLORS.muted} />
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
                ] as Array<[TransactionType, string, Transaction['icon']]>).map(([type, label, icon]) => (
                  <Pressable
                    key={type}
                    onPress={() => {
                      setTransactionType(type);
                      setCategory(categories[type][0].name);
                    }}
                    style={[
                      styles.typeOption,
                      transactionType === type && styles.typeOptionActive,
                      transactionType === type && type === 'income' && styles.typeOptionIncome,
                    ]}
                    accessibilityRole="button"
                    accessibilityState={{ selected: transactionType === type }}
                  >
                    <MaterialCommunityIcons
                      name={icon}
                      size={17}
                      color={transactionType === type ? '#FFFFFF' : COLORS.muted}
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
                  value={amount}
                  onChangeText={(value) => setAmount(value.replace(/[^\d]/g, ''))}
                  placeholder="0"
                  placeholderTextColor="#AAB6C5"
                  keyboardType="number-pad"
                  style={styles.amountInput}
                  accessibilityLabel="Số tiền giao dịch"
                />
                <Text style={styles.currencySuffix}>₫</Text>
              </View>

              <Text style={styles.inputLabel}>Danh mục</Text>
              <View style={styles.categoryGrid}>
                {categories[transactionType].map((item) => (
                  <Pressable
                    key={item.name}
                    onPress={() => setCategory(item.name)}
                    style={[
                      styles.categoryOption,
                      category === item.name && styles.categoryOptionActive,
                    ]}
                    accessibilityRole="button"
                    accessibilityState={{ selected: category === item.name }}
                  >
                    <MaterialCommunityIcons
                      name={item.icon}
                      size={17}
                      color={category === item.name ? COLORS.blue : COLORS.muted}
                    />
                    <Text style={[
                      styles.categoryText,
                      category === item.name && styles.categoryTextActive,
                    ]}>{item.name}</Text>
                  </Pressable>
                ))}
              </View>

              <Text style={styles.inputLabel}>Ghi chú <Text style={styles.optionalText}>· không bắt buộc</Text></Text>
              <TextInput
                value={note}
                onChangeText={setNote}
                placeholder="Ví dụ: Cà phê cùng bạn"
                placeholderTextColor="#AAB6C5"
                style={styles.noteInput}
                returnKeyType="done"
                maxLength={60}
                accessibilityLabel="Ghi chú giao dịch"
              />

              <Pressable
                onPress={saveTransaction}
                style={[
                  styles.saveButton,
                  transactionType === 'income' && styles.saveButtonIncome,
                ]}
                accessibilityRole="button"
              >
                <Text style={styles.saveButtonText}>Lưu giao dịch</Text>
                <MaterialCommunityIcons name="arrow-right" size={19} color="#FFFFFF" />
              </Pressable>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  appHeader: {
    height: 58,
    paddingHorizontal: 22,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.background,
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
    color: COLORS.ink,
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
    backgroundColor: '#FFFFFF',
  },
  notificationDot: {
    position: 'absolute',
    width: 7,
    height: 7,
    top: 8,
    right: 9,
    borderRadius: 4,
    backgroundColor: '#F08B7D',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
  },
  scrollContent: {
    paddingHorizontal: 22,
    paddingTop: 16,
    paddingBottom: 120,
  },
  pageHeading: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 20,
  },
  pageTitle: {
    color: COLORS.ink,
    fontSize: 27,
    lineHeight: 34,
    fontWeight: '800',
    letterSpacing: -0.7,
  },
  pageSubtitle: {
    color: COLORS.muted,
    fontSize: 13,
    marginTop: 3,
  },
  dateBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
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
  listHeading: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  sectionTitle: {
    color: COLORS.ink,
    fontSize: 18,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  sectionSubtitle: {
    color: COLORS.muted,
    fontSize: 12,
    textTransform: 'capitalize',
    marginTop: 4,
  },
  transactionCount: {
    color: COLORS.muted,
    fontSize: 11,
    paddingBottom: 2,
  },
  filterBar: {
    flexDirection: 'row',
    padding: 4,
    borderRadius: 14,
    backgroundColor: '#EAF0F7',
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
    backgroundColor: '#FFFFFF',
    shadowColor: '#223A58',
    shadowOpacity: 0.06,
    shadowRadius: 5,
    shadowOffset: { width: 0, height: 2 },
    elevation: 1,
  },
  filterText: {
    color: COLORS.muted,
    fontSize: 12,
    fontWeight: '600',
  },
  filterTextActive: {
    color: COLORS.blue,
    fontWeight: '700',
  },
  transactionList: {
    backgroundColor: '#FFFFFF',
    borderRadius: 19,
    paddingHorizontal: 14,
    paddingVertical: 2,
    shadowColor: '#46627F',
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
    borderBottomColor: '#EDF1F6',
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
    backgroundColor: '#E8F8F1',
  },
  expenseIcon: {
    backgroundColor: '#EAF3FF',
  },
  transactionInfo: {
    flex: 1,
    minWidth: 0,
  },
  transactionTitle: {
    color: COLORS.ink,
    fontSize: 13,
    fontWeight: '700',
  },
  transactionMeta: {
    color: COLORS.muted,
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
    color: COLORS.ink,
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
    backgroundColor: '#FFFFFF',
    borderRadius: 19,
  },
  emptyIcon: {
    width: 53,
    height: 53,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.paleBlue,
    marginBottom: 12,
  },
  emptyTitle: {
    color: COLORS.ink,
    fontSize: 14,
    fontWeight: '700',
  },
  emptyCaption: {
    color: COLORS.muted,
    fontSize: 12,
    textAlign: 'center',
    lineHeight: 18,
    marginTop: 5,
  },
  fab: {
    position: 'absolute',
    right: 22,
    bottom: 83,
    height: 50,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 17,
    borderRadius: 17,
    backgroundColor: COLORS.blue,
    shadowColor: COLORS.blue,
    shadowOpacity: 0.3,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 5 },
    elevation: 6,
  },
  fabText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  bottomBar: {
    minHeight: 66,
    paddingHorizontal: 12,
    paddingTop: 9,
    paddingBottom: Platform.OS === 'android' ? 8 : 3,
    flexDirection: 'row',
    justifyContent: 'space-around',
    backgroundColor: '#FFFFFF',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#E8EDF3',
  },
  navItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  navLabel: {
    color: '#9AA8BA',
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
  modalScrim: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(17,35,59,0.38)',
  },
  sheet: {
    maxHeight: '91%',
    paddingTop: 10,
    paddingHorizontal: 22,
    paddingBottom: Platform.OS === 'android' ? 10 : 24,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    backgroundColor: '#FFFFFF',
  },
  sheetHandle: {
    width: 38,
    height: 4,
    alignSelf: 'center',
    borderRadius: 2,
    backgroundColor: '#DDE4EC',
    marginBottom: 19,
  },
  sheetHeading: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 17,
  },
  sheetTitle: {
    color: COLORS.ink,
    fontSize: 21,
    fontWeight: '800',
  },
  sheetSubtitle: {
    color: COLORS.muted,
    fontSize: 12,
    marginTop: 4,
  },
  closeButton: {
    width: 35,
    height: 35,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
    backgroundColor: '#F3F6FA',
  },
  sheetContent: {
    paddingBottom: 8,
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
    backgroundColor: '#F2F5F9',
  },
  typeOptionActive: {
    backgroundColor: COLORS.blue,
  },
  typeOptionIncome: {
    backgroundColor: COLORS.green,
  },
  typeOptionText: {
    color: COLORS.muted,
    fontSize: 13,
    fontWeight: '700',
  },
  typeOptionTextActive: {
    color: '#FFFFFF',
  },
  inputLabel: {
    color: COLORS.ink,
    fontSize: 12,
    fontWeight: '700',
    marginBottom: 8,
  },
  amountInputWrap: {
    height: 58,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E5EBF2',
    borderRadius: 14,
    paddingHorizontal: 15,
    marginBottom: 16,
  },
  amountInput: {
    flex: 1,
    color: COLORS.ink,
    fontSize: 22,
    fontWeight: '700',
    paddingVertical: 0,
  },
  currencySuffix: {
    color: COLORS.muted,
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
    borderColor: '#E9EEF4',
    borderRadius: 11,
    backgroundColor: '#FFFFFF',
  },
  categoryOptionActive: {
    borderColor: '#A8CCFA',
    backgroundColor: '#F0F6FF',
  },
  categoryText: {
    color: COLORS.muted,
    fontSize: 11,
    fontWeight: '600',
  },
  categoryTextActive: {
    color: COLORS.blue,
    fontWeight: '700',
  },
  optionalText: {
    color: '#A0ACBB',
    fontSize: 11,
    fontWeight: '400',
  },
  noteInput: {
    height: 46,
    color: COLORS.ink,
    fontSize: 13,
    paddingHorizontal: 13,
    borderWidth: 1,
    borderColor: '#E5EBF2',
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
});
