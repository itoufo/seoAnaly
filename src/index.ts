#!/usr/bin/env node

import { Command } from 'commander';
import { analyzeUrl } from './analyzer';
import { generateReport } from './reporter';
import { DiagnosisPlan, AnalysisOptions } from './types';

const program = new Command();

program
  .name('seo-analy')
  .description('SEO分析ツール - URLを入力してSEO改善レポートを生成')
  .version('1.0.0');

program
  .argument('<url>', '分析対象のURL')
  .option('-q, --quick', '梅プラン（簡易診断）', false)
  .option('-s, --standard', '竹プラン（標準診断）', false)
  .option('-f, --full', '松プラン（フル診断）', false)
  .option('--plan <type>', '診断プラン (quick/standard/full)', 'quick')
  .option('-o, --output <path>', '出力ファイルパス')
  .option('--compare <urls...>', '競合比較URL（松プランのみ）')
  .option('--pdf', 'PDF出力（松プランのみ）', false)
  .action(async (url: string, options) => {
    try {
      // Validate URL
      try {
        new URL(url);
      } catch {
        console.error('❌ 無効なURLです。http:// または https:// から始まるURLを入力してください。');
        process.exit(1);
      }

      // Determine plan
      let plan: DiagnosisPlan = 'quick';
      if (options.full) {
        plan = 'full';
      } else if (options.standard) {
        plan = 'standard';
      } else if (options.quick) {
        plan = 'quick';
      } else if (options.plan) {
        if (['quick', 'standard', 'full'].includes(options.plan)) {
          plan = options.plan as DiagnosisPlan;
        } else {
          console.error('❌ 無効なプランです。quick, standard, full のいずれかを指定してください。');
          process.exit(1);
        }
      }

      const analysisOptions: AnalysisOptions = {
        url,
        plan,
        output: options.output,
        compare: options.compare,
        pdf: options.pdf,
      };

      console.log('');
      console.log('╔═══════════════════════════════════════════════════════════╗');
      console.log('║              SEO Analyzer - 診断開始                       ║');
      console.log('╚═══════════════════════════════════════════════════════════╝');

      // Run analysis
      const result = await analyzeUrl(analysisOptions);

      // Generate report
      console.log('📄 レポートを生成中...');
      const reportPath = await generateReport(result, options.output);

      console.log('');
      console.log('╔═══════════════════════════════════════════════════════════╗');
      console.log('║                    診断完了                                 ║');
      console.log('╚═══════════════════════════════════════════════════════════╝');
      console.log('');
      console.log(`📊 総合スコア: ${result.totalScore}/100`);
      console.log('');
      console.log('📈 カテゴリ別スコア:');
      for (const category of result.categories) {
        const bar = '█'.repeat(Math.round(category.score / 10)) + '░'.repeat(10 - Math.round(category.score / 10));
        console.log(`   ${category.name.padEnd(12)} ${bar} ${category.score}`);
      }
      console.log('');
      console.log(`📁 レポート出力先: ${reportPath}`);
      console.log('');

      // Show top issues
      if (result.prioritizedActions.length > 0) {
        console.log('🎯 優先対応事項 (上位5件):');
        for (const action of result.prioritizedActions.slice(0, 5)) {
          const icon = action.priority === 'high' ? '🔴' : action.priority === 'medium' ? '🟡' : '🟢';
          console.log(`   ${icon} [${action.category}] ${action.issue}`);
        }
        console.log('');
      }

      console.log('詳細はHTMLレポートをご確認ください。');
      console.log('');

    } catch (error) {
      console.error('');
      console.error('❌ エラーが発生しました:');
      if (error instanceof Error) {
        console.error(`   ${error.message}`);
      } else {
        console.error(error);
      }
      process.exit(1);
    }
  });

program.parse();
