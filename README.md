# Tredence Analytics: Self-Pruning Neural Network

This repository contains a Python implementation of a **Self-Pruning Neural Network** evaluated on the CIFAR-10 dataset, alongside a React-based visualization component for analyzing pruning metrics and network behavior.

## 📖 Project Overview

Self-pruning networks learn which connections (or nodes/channels) are critical during the training phase itself, effectively reducing the model size and inference cost automatically. 

### Key Components

*   **`self_pruning_network.py`**: The core Python script. It handles the model architecture, the custom self-pruning logic (gating mechanisms), and the training/evaluation loop.
*   **`self_pruning_viz.jsx`**: A React frontend component designed to visualize the network's pruning behavior, sparsity, and gating distributions.
*   **`results_summary.json`**: Summary logs and metrics of the training and pruning results.

## 📂 Project Structure

```text
TREDENCE/
├── data/                       # CIFAR-10 dataset (git-ignored)
├── self_pruning_network.py     # Core model and training script
├── self_pruning_viz.jsx        # Visualization component (React)
├── results_summary.json        # Training metrics & pruning results
├── training_curves.png         # Generated plot of loss and accuracy
├── gate_distributions.png      # Generated plot of network pruning gates
└── .gitignore                  # Excludes virtual environments and datasets
```

## 🚀 Getting Started

### Prerequisites
Make sure you have your Python virtual environment activated and the required machine learning libraries installed (e.g., `torch`, `torchvision`, `matplotlib`, `numpy`).

### Running the Project

1. **Train the network:**
   This will use the CIFAR-10 dataset in the `data/` folder, train the self-pruning model, and generate summary files and plots.
   ```bash
   python self_pruning_network.py
   ```

2. **Analyze Output:**
   Check `training_curves.png` and `gate_distributions.png` to see how the network dropped unnecessary connections during the run!
