# Moves the mirrors of the lowest priority in an apt mirror list (apt-transport-mirror(1)) behind
# all others: they get the highest priority plus one. A list whose mirrors share one priority, or
# have none, stays as it is (#718). Usage: awk -f demote-mirrors.awk /etc/apt/apt-mirrors.txt
{
  line[NR] = $0
  if (match($0, /priority:[0-9]+/)) {
    value = substr($0, RSTART + 9, RLENGTH - 9) + 0
    priority[NR] = value
    if (lowest == "" || value < lowest) lowest = value
    if (value > highest) highest = value
  }
}
END {
  for (i = 1; i <= NR; i++) {
    if ((i in priority) && priority[i] == lowest && lowest < highest) {
      sub(/priority:[0-9]+/, "priority:" (highest + 1), line[i])
    }
    print line[i]
  }
}
