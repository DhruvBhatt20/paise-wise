import { PrismaClient, TransactionType } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Seeding database...');

  const hashedPassword = await bcrypt.hash('password123', 10);

  const user = await prisma.user.upsert({
    where: { email: 'demo@finsight.ai' },
    update: {},
    create: {
      email: 'demo@finsight.ai',
      password: hashedPassword,
      name: 'Demo User',
      currency: 'USD',
      monthlyIncome: 8000,
    },
  });

  console.log('✅ Demo user created:', user.email);

  // Seed transactions for the last 6 months
  const categories = ['Food & Dining', 'Shopping', 'Transportation', 'Entertainment', 'Bills & Utilities', 'Health', 'Travel'];
  const merchants: Record<string, string[]> = {
    'Food & Dining': ['Swiggy', 'Zomato', 'McDonald\'s', 'Starbucks', 'Domino\'s'],
    'Shopping': ['Amazon', 'Flipkart', 'Myntra', 'H&M', 'Zara'],
    'Transportation': ['Ola', 'Uber', 'IRCTC', 'IndiGo', 'Indian Oil'],
    'Entertainment': ['Netflix', 'Spotify', 'BookMyShow', 'Hotstar', 'Amazon Prime'],
    'Bills & Utilities': ['Airtel', 'Jio', 'BSES', 'HDFC Bank', 'SBI'],
    'Health': ['Apollo Pharmacy', 'Practo', 'Cult.fit', 'PharmEasy', 'MedPlus'],
    'Travel': ['MakeMyTrip', 'Yatra', 'Airbnb', 'OYO', 'IRCTC'],
  };

  const transactions = [];
  const now = new Date();

  for (let i = 0; i < 120; i++) {
    const date = new Date(now);
    date.setDate(date.getDate() - Math.floor(Math.random() * 180));
    const category = categories[Math.floor(Math.random() * categories.length)];
    const merchantList = merchants[category];
    const merchant = merchantList[Math.floor(Math.random() * merchantList.length)];
    const amount = Math.round((Math.random() * 3000 + 50) * 100) / 100;

    transactions.push({
      userId: user.id,
      amount,
      currency: 'USD',
      amountUSD: amount,
      category,
      merchant,
      description: `${merchant} - ${category}`,
      date,
      type: TransactionType.EXPENSE,
      isAnomaly: Math.random() < 0.05,
    });
  }

  // Add income transactions
  for (let i = 0; i < 6; i++) {
    const date = new Date(now);
    date.setMonth(date.getMonth() - i);
    date.setDate(1);
    transactions.push({
      userId: user.id,
      amount: 8000,
      currency: 'USD',
      amountUSD: 8000,
      category: 'Income',
      merchant: 'Employer',
      description: 'Monthly Salary',
      date,
      type: TransactionType.INCOME,
      isAnomaly: false,
    });
  }

  await prisma.transaction.createMany({ data: transactions });
  console.log(`✅ ${transactions.length} transactions seeded`);

  // Seed budgets
  const currentMonth = now.getMonth() + 1;
  const currentYear = now.getFullYear();

  const budgets = [
    { category: 'Food & Dining', amount: 500 },
    { category: 'Shopping', amount: 800 },
    { category: 'Transportation', amount: 300 },
    { category: 'Entertainment', amount: 200 },
    { category: 'Bills & Utilities', amount: 400 },
    { category: 'Health', amount: 250 },
    { category: 'Travel', amount: 600 },
  ];

  for (const budget of budgets) {
    await prisma.budget.upsert({
      where: { userId_category_month_year: { userId: user.id, category: budget.category, month: currentMonth, year: currentYear } },
      update: {},
      create: { userId: user.id, ...budget, month: currentMonth, year: currentYear },
    });
  }
  console.log('✅ Budgets seeded');
  console.log('\n🎉 Seeding complete!');
  console.log('📧 Demo login: demo@finsight.ai | 🔑 Password: password123');
}

main().catch(console.error).finally(() => prisma.$disconnect());
