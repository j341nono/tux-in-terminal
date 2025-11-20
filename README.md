# <img src="assets/tux-term.png" width="40" height="40" alt="TuxTerm Icon" /> TuxTerm

**TuxTerm** は，ブラウザ上で動作するレトロフューチャーなターミナルエミュレーターです．
CRTモニターの走査線やちらつきを再現した画面の中で，インタラクティブなASCIIアートのTux（Linuxマスコット）がユーザーのアシスタントとして動き回ります．

デモは[こちら](http://horror.yu-nagi.com/)

![TuxTerm Screenshot](assets/image.png)


## Demo Commands

TuxTermを起動したら，以下のコマンドを試してみてください．

### 基本コマンド
| コマンド | 説明 |
| --- | --- |
| `help` | 利用可能なコマンドの一覧を表示します． |
| `ls` / `ll` | 現在のディレクトリ内のファイルを表示します． |
| `cat [filename]` | ファイルの内容を表示します．|
| `whoami` | ユーザー名を表示します． |
| `clear` | 画面のログを消去します． |
| `reboot` | システム（ページ）を再起動します．CRTオフのアニメーション付き． |

### アクション & エフェクト
| コマンド | 説明 |
| --- | --- |
| `fish` | Tuxにお魚を与えます． |
| `dance` | Tuxが軽快にダンスを披露します． |
| `matrix` | 背景にマトリックス風のコードが降り注ぎます． |


## Tech Stack

* **Framework**: Next.js (React)
* **Language**: TypeScript
* **Styling**: Tailwind CSS
* **Font**: VT323 (Google Fonts)
* **Animation**: Native DOM Manipulation & Canvas API

## インストール (Installation)

以下のコマンドで環境をセットアップしてください．

```bash
# リポジトリのクローン
git clone https://github.com/j341nono/tux-in-terminal.git
cd tux-in-terminal

# 依存パッケージのインストール
npm install
```

以下のコマンドで開発サーバーを起動してください．

```bash
npm run dev
```

本番環境では静的サイトとしての運用を想定しているため，以下のように静的ファイルサーバーを立ち上げてください．
```bash
npm run build
npx serve@latest out
```



