      </select>

      {p.category === '__custom__' && (
        <input className="field" placeholder="New category name" required value={p.newCategory} onChange={e => p.setNewCategory(e.target.value)} />
      )}

      <input
        className="field"
        placeholder={
          p.kind === 'income'
            ? 'Client / channel (optional)'
            : 'Merchant (optional)'
        }
        value={p.source}
        onChange={e => p.setSource(e.target.value)}
      />

      <input
        className="field"
        type="date"
        required
        value={p.date}
        onChange={e => p.setDate(e.target.value)}
      />

      <input
        className="field"
        placeholder="Note (optional)"
        value={p.note}
        onChange={e => p.setNote(e.target.value)}
      />

      <button className="btn flex items-center justify-center gap-2 lg:col-span-3">
        <Plus size={16} /> Save transaction
      </button>
    </form>
  );
}
