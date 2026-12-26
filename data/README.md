# Dataset: Kaggle PaySim Synthetic Financial Dataset

This project uses the **PaySim** synthetic mobile money transaction dataset from Kaggle.

## Expected File

Place the downloaded CSV file directly inside this `data/` directory as:

```
data/PS_20174392719_1491204439457_log.csv
```

> **Note:** `data/*.csv` is ignored by `.gitignore` so the large raw dataset is never committed to Git.

## Download Instructions

### Option 1: Manual Download
1. Go to the Kaggle dataset page: [Synthetic Financial Datasets For Fraud Detection (PaySim)](https://www.kaggle.com/datasets/ealaxi/paysim1)
2. Sign in to your Kaggle account and click **Download**.
3. Extract the ZIP archive and move `PS_20174392719_1491204439457_log.csv` into `data/`.

### Option 2: Kaggle CLI
If you have the [Kaggle CLI](https://github.com/Kaggle/kaggle-api) installed and configured (`kaggle.json`):

```bash
kaggle datasets download -d ealaxi/paysim1 -p data --unzip
```
