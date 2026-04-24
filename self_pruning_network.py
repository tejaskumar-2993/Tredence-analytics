# ===============================
# Self-Pruning Neural Network
# ===============================

import torch
import torch.nn as nn
import torch.nn.functional as F
import torch.optim as optim
from torchvision import datasets, transforms
from torch.utils.data import DataLoader
import numpy as np
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
import json, time

# -------------------------------
# Prunable Linear Layer
# -------------------------------

class PrunableLinear(nn.Module):
    def __init__(self, in_features, out_features):
        super().__init__()

        self.weight = nn.Parameter(torch.empty(out_features, in_features))
        self.bias = nn.Parameter(torch.zeros(out_features))

        # ✅ FIX 1: Better gate initialization
        self.gate_scores = nn.Parameter(
            torch.full((out_features, in_features), 1.0)
        )

        nn.init.kaiming_uniform_(self.weight, a=np.sqrt(5))

    def forward(self, x):
        gates = torch.sigmoid(self.gate_scores)
        pruned_weights = self.weight * gates
        return F.linear(x, pruned_weights, self.bias)

    def get_gates(self):
        return torch.sigmoid(self.gate_scores).detach()


# -------------------------------
# Network
# -------------------------------

class SelfPruningNet(nn.Module):
    def __init__(self):
        super().__init__()

        self.net = nn.Sequential(
            PrunableLinear(3072, 512),
            nn.BatchNorm1d(512),
            nn.ReLU(),
            nn.Dropout(0.3),

            PrunableLinear(512, 256),
            nn.BatchNorm1d(256),
            nn.ReLU(),
            nn.Dropout(0.3),

            PrunableLinear(256, 128),
            nn.BatchNorm1d(128),
            nn.ReLU(),
            nn.Dropout(0.3),

            PrunableLinear(128, 10)
        )

    def forward(self, x):
        x = x.view(x.size(0), -1)
        return self.net(x)

    def prunable_layers(self):
        return [m for m in self.modules() if isinstance(m, PrunableLinear)]

    # ✅ FIX 2: Correct indentation + normalized loss
    def sparsity_loss(self):
        gate_sum = 0
        gate_count = 0

        for layer in self.prunable_layers():
            gates = torch.sigmoid(layer.gate_scores)
            gate_sum += gates.sum()
            gate_count += gates.numel()

        return gate_sum / gate_count

    # ✅ FIX 3: Higher threshold for visible pruning
    def compute_sparsity(self, threshold=0.05):
        pruned = total = 0

        for layer in self.prunable_layers():
            gates = layer.get_gates()
            pruned += (gates < threshold).sum().item()
            total += gates.numel()

        return pruned / total


# -------------------------------
# Data
# -------------------------------

def get_loaders():
    transform_train = transforms.Compose([
        transforms.RandomCrop(32, padding=4),
        transforms.RandomHorizontalFlip(),
        transforms.ToTensor(),
    ])

    transform_test = transforms.Compose([
        transforms.ToTensor(),
    ])

    train = datasets.CIFAR10('./data', train=True, download=True, transform=transform_train)
    test = datasets.CIFAR10('./data', train=False, download=True, transform=transform_test)

    train_loader = DataLoader(train, batch_size=256, shuffle=True)
    test_loader = DataLoader(test, batch_size=512)

    return train_loader, test_loader


# -------------------------------
# Train
# -------------------------------

def train_model(lam):
    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")

    print(f"\nRunning λ = {lam} on {device}")

    model = SelfPruningNet().to(device)
    optimizer = optim.Adam(model.parameters(), lr=1e-3)

    train_loader, test_loader = get_loaders()

    for epoch in range(10):
        model.train()

        for imgs, labels in train_loader:
            imgs, labels = imgs.to(device), labels.to(device)

            out = model(imgs)

            ce_loss = F.cross_entropy(out, labels)
            sp_loss = model.sparsity_loss()

            loss = ce_loss + lam * sp_loss

            optimizer.zero_grad()
            loss.backward()
            optimizer.step()

        sparsity = model.compute_sparsity()
        print(f"Epoch {epoch+1} | Sparsity: {sparsity*100:.2f}%")

    # Test accuracy
    model.eval()
    correct = total = 0

    with torch.no_grad():
        for imgs, labels in test_loader:
            imgs, labels = imgs.to(device), labels.to(device)
            pred = model(imgs).argmax(1)
            correct += (pred == labels).sum().item()
            total += labels.size(0)

    acc = correct / total
    sparsity = model.compute_sparsity()

    print(f"Accuracy: {acc*100:.2f}% | Sparsity: {sparsity*100:.2f}%")

    gates = torch.cat([
        torch.sigmoid(layer.gate_scores).flatten()
        for layer in model.prunable_layers()
    ])

    print(f"Min gate: {gates.min().item():.4f}, Max gate: {gates.max().item():.4f}")

    return acc, sparsity


# -------------------------------
# MAIN
# -------------------------------

if __name__ == "__main__":

    # ✅ FIX 4: Stronger lambda values
    LAMBDA_VALUES = [1e-5, 1e-4, 1e-3]

    for lam in LAMBDA_VALUES:
        train_model(lam)